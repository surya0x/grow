import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, isDay, isoDay, mondayOf, nextWeekly, phoneNumber, rupiahAmount, similarName, timeRange, whatsappUrl } from '../lib/les.ts';
import { shiftMonth } from '../app/admin/jadwal/dates.ts';

test('days and weeks follow WIB, including across midnight UTC and the new year', () => {
  assert.equal(isoDay('2026-12-31T17:30:00Z'), '2027-01-01');
  assert.equal(mondayOf('2027-01-03'), '2026-12-28');
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(timeRange('2026-12-31T16:30:00Z', '2026-12-31T18:00:00Z'), '23.30–01.00');
  assert.equal(isDay('2027-02-29'), false);
  assert.equal(isDay('2028-02-29'), true);
});

test('repeating a class keeps its weekday and time and never lands in the past', () => {
  const from = new Date('2026-12-01T08:00:00Z');
  assert.equal(nextWeekly(from, new Date('2026-12-28T09:00:00Z')).toISOString(), '2026-12-29T08:00:00.000Z');
  assert.equal(nextWeekly(from, new Date('2026-12-29T08:00:01Z')).toISOString(), '2027-01-05T08:00:00.000Z');
  assert.equal(nextWeekly(from, new Date('2026-11-01T00:00:00Z')).toISOString(), '2026-12-08T08:00:00.000Z');
});

test('months step across the year', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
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

test('name suggestions accept short forms but not a shared first letter or a different child', () => {
  for (const [a, b] of [['Aulia Putri', 'aulia putri rahma'], ['Aulia P.', 'Aulia Putri'], ['Bima', 'Bima Sakti']]) assert.equal(similarName(a, b), true, `${a} ~ ${b}`);
  for (const [a, b] of [['Aulia Putri', 'Aulia Rahma'], ['A. Putra', 'Ahmad'], ['', 'Bima'], ['Al', 'Alya']]) assert.equal(similarName(a, b), false, `${a} !~ ${b}`);
});

test('message text cannot break out of the WhatsApp link', () => {
  const url = new URL(whatsappUrl('6281234567890', 'A & B?x=1#y\nbaris'));
  assert.equal(url.pathname, '/6281234567890');
  assert.equal(url.searchParams.get('text'), 'A & B?x=1#y\nbaris');
  assert.equal(url.hash, '');
});
