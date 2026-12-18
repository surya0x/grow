import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailAddress, registrationBuckets } from '../lib/registration.ts';

test('registrations normalize the identity used by signup and its quota', () => {
  assert.equal(emailAddress('  Murid@Example.org '), 'murid@example.org');
  for (const value of [null, '@example.org', 'a b@example.org', 'a@example', `${'a'.repeat(255)}@example.org`]) {
    assert.equal(emailAddress(value), null);
  }
});

test('untrusted or malformed forwarding headers share a bucket; a trusted address changes only the IP bucket', () => {
  const email = 'murid@example.org';
  const secret = 'test-only-key';
  const empty = registrationBuckets(new Headers(), 'x-real-ip', email, secret);
  const spoof = new Headers({ 'x-forwarded-for': '192.0.2.1', 'x-real-ip': '192.0.2.2, 192.0.2.3' });
  assert.deepEqual(registrationBuckets(spoof, 'x-real-ip', email, secret), empty);
  const valid = registrationBuckets(new Headers({ 'x-real-ip': '192.0.2.2' }), 'x-real-ip', email, secret);
  assert.notEqual(valid.p_ip, empty.p_ip);
  assert.equal(valid.p_email, empty.p_email);
  assert.match(valid.p_email, /^[a-f0-9]{64}$/);
});
