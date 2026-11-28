'use strict';

const LIMITS = Object.freeze({ name: 100, email: 254, subject: 150, message: 5000 });
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value) { return typeof value === 'string' ? value.trim() : ''; }

function validateContact(body) {
  const data = {
    name: clean(body && body.name),
    email: clean(body && body.email).toLowerCase(),
    subject: clean(body && body.subject),
    message: clean(body && body.message),
  };
  const errors = {};
  if (!data.name) errors.name = 'Name is required.';
  else if (data.name.length > LIMITS.name) errors.name = `Name must be ${LIMITS.name} characters or fewer.`;
  if (!data.email || !EMAIL_PATTERN.test(data.email) || data.email.length > LIMITS.email) errors.email = 'A valid email address is required.';
  if (!data.subject) errors.subject = 'Subject is required.';
  else if (data.subject.length > LIMITS.subject) errors.subject = `Subject must be ${LIMITS.subject} characters or fewer.`;
  if (!data.message) errors.message = 'Message is required.';
  else if (data.message.length > LIMITS.message) errors.message = `Message must be ${LIMITS.message} characters or fewer.`;
  return { data, errors, valid: Object.keys(errors).length === 0 };
}

module.exports = { LIMITS, validateContact };
