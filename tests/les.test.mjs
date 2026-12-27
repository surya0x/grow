import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, isDay, isoDay, mondayOf, phoneNumber, rupiahAmount, timeRange, whatsappUrl } from '../lib/les.ts';

test('days and weeks follow WIB, including across midnight UTC and the new year', () => {
  assert.equal(isoDay('2026-12-31T17:30:00Z'), '2027-01-01');
  assert.equal(mondayOf('2027-01-03'), '2026-12-28');
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(timeRange('2026-12-31T16:30:00Z', '2026-12-31T18:00:00Z'), '23.30–01.00');
  assert.equal(isDay('2027-02-29'), false);
  assert.equal(isDay('2028-02-29'), true);
});

test('phone numbers become one WhatsApp format or are refused', () => {
  for (const input of ['0812-3456-7890', '+62 812 3456 7890', '6281234567890']) assert.equal(phoneNumber(input), '6281234567890');
  for (const input of ['', '12345', '0812abc4567', '+1 415 555 0100']) assert.equal(phoneNumber(input), null);
});

test('amounts accept Indonesian grouping but never guess', () => {
  assert.equal(rupiahAmount('Rp 600.000'), 600000);
  assert.equal(rupiahAmount('600000'), 600000);
  assert.equal(rupiahAmount('0'), 0);
  for (const input of ['600,000', '6.00', '60.0000', '-5', '1e6', '', '100000001', null]) assert.equal(rupiahAmount(input), null);
});

test('message text cannot break out of the WhatsApp link', () => {
  const url = new URL(whatsappUrl('6281234567890', 'A & B?x=1#y\nbaris'));
  assert.equal(url.pathname, '/6281234567890');
  assert.equal(url.searchParams.get('text'), 'A & B?x=1#y\nbaris');
  assert.equal(url.hash, '');
});
