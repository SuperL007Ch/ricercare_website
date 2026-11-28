(() => {
  'use strict';
  const form = document.querySelector('#contact-form');
  if (!form) return;
  const fields = ['name', 'email', 'subject', 'message'];
  const status = document.querySelector('#form-status');
  const button = form.querySelector('button[type="submit"]');
  const buttonLabel = button.querySelector('.button-label');
  const counter = document.querySelector('#message-count');
  let sending = false;
  document.querySelector('#form-started-at').value = String(Date.now());

  function validationErrors(values) {
    const errors = {};
    if (!values.name.trim()) errors.name = 'Please enter your name.';
    else if (values.name.trim().length > 100) errors.name = 'Name must be 100 characters or fewer.';
    if (!values.email.trim()) errors.email = 'Please enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || values.email.length > 254) errors.email = 'Please enter a valid email address.';
    if (!values.subject.trim()) errors.subject = 'Please enter a subject.';
    else if (values.subject.trim().length > 150) errors.subject = 'Subject must be 150 characters or fewer.';
    if (!values.message.trim()) errors.message = 'Please enter a message.';
    else if (values.message.trim().length > 5000) errors.message = 'Message must be 5000 characters or fewer.';
    return errors;
  }
  function valuesFromForm() { return Object.fromEntries(new FormData(form).entries()); }
  function showErrors(errors, focusFirst = false) {
    fields.forEach((name) => {
      const input = form.elements[name];
      const message = errors[name] || '';
      document.querySelector(`#${name}-error`).textContent = message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      input.setAttribute('aria-describedby', `${name}-error`);
    });
    const first = fields.find((name) => errors[name]);
    if (focusFirst && first) form.elements[first].focus();
  }
  fields.forEach((name) => form.elements[name].addEventListener('input', () => {
    const currentErrors = Object.fromEntries(fields.map((field) => [field, document.querySelector(`#${field}-error`).textContent]));
    currentErrors[name] = validationErrors(valuesFromForm())[name] || '';
    showErrors(currentErrors);
    status.textContent = '';
    status.className = 'form-status';
  }));
  form.elements.message.addEventListener('input', () => { counter.textContent = `${form.elements.message.value.length} / 5000`; });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    const values = valuesFromForm();
    const errors = validationErrors(values);
    showErrors(errors, true);
    if (Object.keys(errors).length) { status.textContent = 'Please check the highlighted fields.'; status.className = 'form-status is-error'; return; }
    sending = true; button.disabled = true; buttonLabel.textContent = 'Sending…'; status.textContent = 'Sending your message…'; status.className = 'form-status';
    try {
      const response = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(values) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'We could not send your message. Please try again.');
      form.reset(); document.querySelector('#form-started-at').value = String(Date.now()); counter.textContent = '0 / 5000'; showErrors({});
      status.textContent = 'Thank you. Your message has been sent successfully.'; status.className = 'form-status is-success';
    } catch (error) { status.textContent = error.message || 'We could not send your message. Please try again.'; status.className = 'form-status is-error'; }
    finally { sending = false; button.disabled = false; buttonLabel.textContent = 'Send message'; }
  });
})();
