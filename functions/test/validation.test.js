'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateContact } = require('../validation');

test('accepts and normalises a valid contact message', () => {
  const result = validateContact({ name: ' Ada ', email: 'ADA@example.com ', subject: ' Hello ', message: ' A useful message. ' });
  assert.equal(result.valid, true);
  assert.deepEqual(result.data, { name: 'Ada', email: 'ada@example.com', subject: 'Hello', message: 'A useful message.' });
});

test('rejects missing and invalid values', () => {
  const result = validateContact({ name: '', email: 'not-an-email', subject: '', message: '' });
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors), ['name', 'email', 'subject', 'message']);
});

test('enforces maximum field lengths', () => {
  const result = validateContact({ name: 'a'.repeat(101), email: `${'a'.repeat(245)}@example.com`, subject: 's'.repeat(151), message: 'm'.repeat(5001) });
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors), ['name', 'email', 'subject', 'message']);
});
