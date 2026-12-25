import { test } from 'node:test';
import assert from 'node:assert/strict';
import writeXlsxFile from 'write-excel-file/node';
import { readSheet } from 'read-excel-file/node';
import {
  TEMPLATE_HEADERS,
  buildCsvTemplate,
  parseCsv,
  parseSpreadsheetRows,
  slugifyPackageId,
  validateDraftPackage,
} from '../app/admin/paket/spreadsheet.ts';

function make30Rows() {
  const rows = [Array.from(TEMPLATE_HEADERS)];
  for (let i = 1; i <= 30; i++) {
    if (i <= 18) {
      rows.push([
        i, 'Pilihan Ganda', 'Bilangan', i === 1 ? 'Stimulus singkat.' : '',
        `Pertanyaan PG nomor ${i}?`, `Opsi A ${i}`, `Opsi B ${i}`, `Opsi C ${i}`, `Opsi D ${i}`, '',
        'B', `Pembahasan nomor ${i}.`,
      ]);
    } else if (i <= 24) {
      rows.push([
        i, 'PG Kompleks', 'Aljabar', '',
        `Pertanyaan MCMA nomor ${i}?`, `Pilihan A ${i}`, `Pilihan B ${i}`, `Pilihan C ${i}`, `Pilihan D ${i}`, '',
        'A, C', `Pembahasan kompleks nomor ${i}.`,
      ]);
    } else {
      rows.push([
        i, 'Kategori', 'Geometri', '',
        `Tentukan Benar/Salah nomor ${i}.`, `Pernyataan 1 (${i})`, `Pernyataan 2 (${i})`, `Pernyataan 3 (${i})`, '', '',
        i % 2 === 0 ? 'Benar, Salah, Benar' : 'B, S, B', `Pembahasan kategori nomor ${i}.`,
      ]);
    }
  }
  return rows;
}

test('slugifyPackageId produces clean valid package IDs from Indonesian titles', () => {
  assert.equal(slugifyPackageId('Matematika — Paket 03'), 'matematika-paket-03');
  assert.equal(slugifyPackageId('  Bahasa Indonesia (Sesi 2)  '), 'bahasa-indonesia-sesi-2');
});

test('parseCsv handles UTF-8 BOM, semicolon delimiter from Indonesian Excel, and quoted multiline fields', () => {
  const csv = '\uFEFFnomor;bentuk;pertanyaan\r\n1;Pilihan Ganda;"Baris 1\nBaris 2 ""kutip"""\r\n';
  const rows = parseCsv(csv);
  assert.deepEqual(rows, [
    ['nomor', 'bentuk', 'pertanyaan'],
    ['1', 'Pilihan Ganda', 'Baris 1\nBaris 2 "kutip"'],
  ]);
});

test('parseSpreadsheetRows converts human-friendly Excel/CSV answers into a fully valid 30-item package', () => {
  const rows = make30Rows();
  const parsed = parseSpreadsheetRows(rows);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.items.length, 30);
  assert.deepEqual(parsed.items[0].key, [1]); // B -> 1
  assert.deepEqual(parsed.items[18].key, [0, 2]); // A, C -> [0, 2]
  assert.deepEqual(parsed.items[24].key, [0, 1, 0]); // B, S, B -> [0, 1, 0]

  const { result } = validateDraftPackage(
    { id: 'matematika-paket-03', title: 'Matematika — Paket 03', subject: 'Matematika', duration_minutes: 75 },
    parsed.items,
  );
  assert.equal(typeof result, 'object');
  assert.equal(result.items.length, 30);
  assert.equal(result.items[0].stimulus, 'Stimulus singkat.');
  assert.equal('stimulus' in result.items[1], false);
});

test('real .xlsx round-trip through write-excel-file and read-excel-file parses cleanly', async () => {
  const rows = make30Rows();
  const sheetData = rows.map((row, idx) =>
    row.map((val) => ({
      value: val,
      type: idx > 0 && typeof val === 'number' ? Number : String,
    })),
  );
  const buffer = await writeXlsxFile([{ sheet: 'Soal', data: sheetData }]).toBuffer();
  const readBack = await readSheet(buffer);
  const parsed = parseSpreadsheetRows(readBack);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.items.length, 30);
});

test('parseSpreadsheetRows reports clear Indonesian errors for malformed rows and builds 30-row CSV template', () => {
  const bad = [
    Array.from(TEMPLATE_HEADERS),
    [1, 'Pilihan Ganda', 'Bilangan', '', 'Soal?', 'Satu', 'Dua', '', '', '', 'D', 'Bahasan.'],
  ];
  const parsed = parseSpreadsheetRows(bad);
  assert.ok(parsed.errors.some((e) => e.includes('30 soal')));
  assert.ok(parsed.errors.some((e) => e.includes('Kunci "D" tidak valid')));

  const templateCsv = buildCsvTemplate();
  const templateRows = parseCsv(templateCsv);
  assert.equal(templateRows.length, 31); // header + 30 slots
});

test('question image IDs survive draft validation and cannot point to external URLs', () => {
  const { items } = parseSpreadsheetRows(make30Rows());
  const meta = { id: 'mtk-03', title: 'Matematika 03', subject: 'Matematika', duration_minutes: 75 };
  items[0].imageId = crypto.randomUUID();
  const { result } = validateDraftPackage(meta, items);
  assert.equal(typeof result, 'object');
  assert.equal(result.items[0].imageId, items[0].imageId);
  assert.equal('imageId' in result.items[1], false);
  items[0].imageId = 'https://example.org/photo.jpg';
  assert.match(validateDraftPackage(meta, items).result, /ID gambar tidak valid/);
});
