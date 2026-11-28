'use strict';

const crypto = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { setGlobalOptions } = require('firebase-functions/v2');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { logger } = require('firebase-functions');
const { validateContact } = require('./validation');

initializeApp();
setGlobalOptions({ region: 'europe-west6', maxInstances: 10 });

const resendApiKey = defineSecret('RESEND_API_KEY');
const notificationEmail = defineSecret('CONTACT_NOTIFICATION_EMAIL');
const fromEmail = defineSecret('CONTACT_FROM_EMAIL');
const RATE_LIMIT_MS = 30 * 1000;

function clientAddress(request) {
  const forwarded = request.get('x-forwarded-for');
  return (forwarded ? forwarded.split(',')[0] : request.ip || 'unknown').trim();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

async function sendNotification(message, messageId) {
  const apiKey = resendApiKey.value();
  const to = notificationEmail.value();
  const from = fromEmail.value();
  if (!apiKey || !to || !from) { logger.warn('Contact saved; email secrets are not fully configured.', { messageId }); return; }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: message.email,
      subject: `Brinchi contact: ${message.subject}`,
      text: `Name: ${message.name}\nEmail: ${message.email}\nSubject: ${message.subject}\n\n${message.message}\n\nFirestore message: ${messageId}`,
      html: `<h2>New Brinchi contact request</h2><p><strong>Name:</strong> ${escapeHtml(message.name)}<br><strong>Email:</strong> ${escapeHtml(message.email)}<br><strong>Subject:</strong> ${escapeHtml(message.subject)}</p><p>${escapeHtml(message.message).replace(/\n/g, '<br>')}</p><p><small>Firestore message: ${messageId}</small></p>`,
    }),
  });
  if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}`);
}

exports.contact = onRequest({ secrets: [resendApiKey, notificationEmail, fromEmail], timeoutSeconds: 30 }, async (request, response) => {
  response.set('Cache-Control', 'no-store');
  if (request.method !== 'POST') { response.set('Allow', 'POST'); response.status(405).json({ error: 'Method not allowed.' }); return; }
  if (request.get('sec-fetch-site') === 'cross-site') { response.status(403).json({ error: 'Request not allowed.' }); return; }
  if (Number(request.get('content-length') || 0) > 16000) { response.status(413).json({ error: 'Message is too large.' }); return; }
  if (typeof request.body !== 'object' || request.body === null || Array.isArray(request.body)) { response.status(400).json({ error: 'Invalid request.' }); return; }
  if (request.body.company) { response.status(200).json({ ok: true }); return; }

  const { data, errors, valid } = validateContact(request.body);
  if (!valid) { response.status(400).json({ error: 'Please check the form fields.', fields: errors }); return; }

  const db = getFirestore();
  const addressHash = crypto.createHash('sha256').update(clientAddress(request)).digest('hex');
  const rateRef = db.collection('contactRateLimits').doc(addressHash);
  const messageRef = db.collection('contactMessages').doc();
  try {
    await db.runTransaction(async (transaction) => {
      const rateSnapshot = await transaction.get(rateRef);
      const lastSubmittedAt = rateSnapshot.get('lastSubmittedAt');
      if (lastSubmittedAt && Date.now() - lastSubmittedAt.toMillis() < RATE_LIMIT_MS) {
        const error = new Error('rate-limited'); error.code = 'rate-limited'; throw error;
      }
      transaction.set(rateRef, { lastSubmittedAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000) });
      transaction.create(messageRef, { ...data, createdAt: FieldValue.serverTimestamp(), status: 'pending' });
    });
  } catch (error) {
    if (error.code === 'rate-limited') { response.status(429).json({ error: 'Please wait a moment before sending another message.' }); return; }
    logger.error('Unable to save contact request.', error); response.status(500).json({ error: 'We could not save your message. Please try again.' }); return;
  }

  try { await sendNotification(data, messageRef.id); }
  catch (error) { logger.error('Contact saved, but notification email failed.', { messageId: messageRef.id, error: error.message }); }
  response.status(201).json({ ok: true, id: messageRef.id });
});
