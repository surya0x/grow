import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMonth, localWib, parseWib } from '../app/admin/jadwal/dates.ts';

test('WIB scheduling crosses the UTC month and keeps midnight as 00:00', () => {
  const open = parseWib('2027-01-01T00:00');
  assert.equal(open?.toISOString(), '2026-12-31T17:00:00.000Z');
  assert.equal(localWib(open), '2027-01-01T00:00');
  assert.equal(isMonth('2027-01'), true);
});

test('invalid local dates are rejected instead of normalized into a different day', () => {
  assert.equal(parseWib('2027-02-29T08:00'), null);
  assert.equal(parseWib('2028-02-29T24:00'), null);
  assert.equal(parseWib('2028-02-29T08:00')?.toISOString(), '2028-02-29T01:00:00.000Z');
  assert.equal(isMonth('2027-13'), false);
});
