import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { analyzeOutcomes, classifyCompetency, classifyTopicDomain, compareCycle, competencyBreakdown, countStatuses, describeAttempt, domainBreakdown, formatDuration, OFFICIAL_MATH_FRAMEWORK, phaseAggregate, summarize, topicBreakdown, topicHeading, topicReviewLabel } from '../lib/results.ts';
import { buildReport } from '../lib/report.ts';
import { buildAdminAttemptReport, buildAdminGroupReport, formatPdfPercent, pdfFilenameSlug } from '../lib/admin-report.ts';
import { answerStatus } from '../app/murid/tryout/exam-data.ts';

const item = { number: 1, prompt: 'Tentukan nilai x.', options: ['A', 'B'], key: [0], explanation: 'Pembahasan.', value: [0], status: 'correct', type: 'single', topic: 'Aljabar' };

test('topic review counts wrong and blank questions out of each topic total, excluding mastered topics', () => {
  const summary = summarize([
    item,
    { ...item, type: 'category', topic: 'Geometri', status: 'empty' },
    { ...item, type: 'multiple', topic: 'Aljabar', status: 'wrong' },
    { ...item, topic: 'Aljabar', status: 'empty' },
    { ...item, topic: 'Bilangan' },
  ]);
  assert.deepEqual(summary.weakTopics, [
    { name: 'Geometri', review: 1, total: 1 },
    { name: 'Aljabar', review: 2, total: 3 },
  ]);
  assert.match(topicHeading(summary), /^2 topik /);
  assert.match(topicReviewLabel(summary.weakTopics[1]), /^2 dari 3 soal /);
  assert.equal(summary.score, 40);
  assert.equal(answerStatus({ ...item, type: 'category' }, { value: [1, -1], flagged: true }), 'Sebagian');
});

test('review prioritizes exact fractions before Indonesian topic names even when percentages round to a tie', () => {
  const group = (topic, total, review) => Array.from({ length: total }, (_, index) => ({
    topic, status: index < review ? 'wrong' : 'correct',
  }));
  const summary = summarize([
    ...group('Geometri', 6, 2),
    ...group('Aljabar', 3, 1),
    ...group('Statistika', 100, 33),
    ...group('Bilangan', 100, 33),
  ]);
  assert.deepEqual(summary.weakTopics.map(({ name }) => name), ['Aljabar', 'Geometri', 'Bilangan', 'Statistika']);
});

test('only a perfect attempt indicates zero topics; all blanks and missing data have no topic assessment', () => {
  const perfect = summarize([item]);
  assert.deepEqual(perfect.weakTopics, []);
  assert.match(topicHeading(perfect), /^0 topik /);
  for (const items of [[], [{ ...item, status: 'empty' }]]) {
    const summary = summarize(items);
    assert.deepEqual(summary, { score: 0, hasAnswered: false, weakTopics: [] });
    assert.doesNotMatch(topicHeading(summary), /\d/);
  }
});

test('paired scores distinguish fully answered wrong items from unfinished or empty attempts', () => {
  const wrong = { ...item, status: 'wrong' };
  const empty = { ...item, status: 'empty' };
  assert.deepEqual(summarize([wrong]).weakTopics, [{ name: 'Aljabar', review: 1, total: 1 }]);
  assert.deepEqual(compareCycle([wrong], [empty]), { awal: 0, akhir: null, change: null });
  assert.deepEqual(compareCycle(undefined, [item]), { awal: null, akhir: 100, change: null });
  assert.deepEqual(compareCycle([wrong], [item]), { awal: 0, akhir: 100, change: 100 });
});

test('result produces a parseable multipage PDF when subtopics exceed one page', async () => {
  const date = '2026-12-10T10:00:00Z';
  const result = Array.from({ length: 60 }, (_, index) => ({ topic: `Perbandingan dan pengukuran ${index} — α`, status: 'wrong' }));
  const bytes = await buildReport({ id: 'test', title: 'Matematika — Paket 01', subject: 'Matematika', phase: null, finished_at: date, result });
  const document = await PDFDocument.load(bytes);
  assert.equal(document.getTitle(), 'Laporan Hasil Tryout | Grow TKA SMP');
  assert.ok(document.getPageCount() > 1);
});

test('topicBreakdown and phaseAggregate summarize single-phase Awal or Akhir attempts cleanly', () => {
  const attemptA = [
    { topic: 'Aljabar', status: 'correct' },
    { topic: 'Aljabar', status: 'wrong' },
    { topic: 'Bilangan', status: 'correct' },
    { topic: 'Geometri', status: 'empty' },
  ];
  const attemptEmpty = [{ topic: 'Aljabar', status: 'empty' }];
  assert.deepEqual(countStatuses(attemptA), { correct: 2, wrong: 1, empty: 1, total: 4, hasAnswered: true });
  const breakdown = topicBreakdown(attemptA);
  assert.deepEqual(breakdown.map((t) => [t.name, t.correct, t.review, t.total]), [
    ['Geometri', 0, 1, 1],
    ['Aljabar', 1, 1, 2],
    ['Bilangan', 1, 0, 1],
  ]);
  const agg = phaseAggregate([attemptA, attemptEmpty]);
  assert.ok(agg);
  assert.equal(agg.count, 1);
  assert.equal(agg.average, 50);
  assert.equal(agg.topics.find((t) => t.topic === 'Bilangan')?.accuracy, 100);
  assert.equal(phaseAggregate([attemptEmpty]), null);
});

test('analyzeOutcomes computes KPIs, score distribution, weakest/strongest topics, and student attention list', () => {
  const analysis = analyzeOutcomes([
    {
      id: 'a1', user_id: 'u1', title: 'Paket 01', subject: 'Matematika', phase: 'awal',
      finished_at: '2026-12-17T06:00:00Z',
      result: [
        { topic: 'Bilangan', status: 'correct' },
        { topic: 'Aljabar', status: 'wrong' },
        { topic: 'Aljabar', status: 'empty' },
        { topic: 'Geometri', status: 'wrong' },
      ],
    },
    {
      id: 'a2', user_id: 'u2', title: 'Paket 02', subject: 'Matematika', phase: 'akhir',
      finished_at: '2026-12-18T06:00:00Z',
      result: [
        { topic: 'Bilangan', status: 'correct' },
        { topic: 'Aljabar', status: 'correct' },
        { topic: 'Aljabar', status: 'correct' },
        { topic: 'Geometri', status: 'correct' },
      ],
    },
  ]);
  assert.ok(analysis);
  assert.equal(analysis.totalAttempts, 2);
  assert.equal(analysis.uniqueStudents, 2);
  assert.equal(analysis.average, 63);
  assert.equal(analysis.lowest, 25);
  assert.equal(analysis.highest, 100);
  assert.equal(analysis.awalAverage, 25);
  assert.equal(analysis.akhirAverage, 100);
  assert.equal(analysis.buckets.find((b) => b.key === 'high')?.count, 1);
  assert.equal(analysis.buckets.find((b) => b.key === 'low')?.count, 1);
  assert.equal(analysis.weakestTopics[0].topic, 'Aljabar');
  assert.equal(analysis.strongestTopics[0].topic, 'Bilangan');
  assert.equal(analysis.needsAttention[0].user_id, 'u1');
});

test('descriptive analysis produces duration, per-format stats, and Indonesian findings/recommendations', () => {
  assert.equal(formatDuration(285), '4 menit 45 detik');
  assert.equal(formatDuration(3660), '1 jam 1 menit');
  const sample = {
    id: 'a1', user_id: 'u1', title: 'Matematika — Paket 01', subject: 'Matematika', phase: 'awal',
    started_at: '2026-12-17T06:12:23Z', finished_at: '2026-12-17T06:17:08Z', finish_reason: 'manual',
    result: [
      { topic: 'Bilangan', status: 'correct', type: 'single' },
      { topic: 'Fungsi linear', status: 'wrong', type: 'multiple' },
      { topic: 'Fungsi linear', status: 'wrong', type: 'multiple' },
      { topic: 'Geometri', status: 'wrong', type: 'category' },
    ],
  };
  const overall = analyzeOutcomes([sample], 'Keseluruhan hasil tryout');
  assert.ok(overall);
  assert.equal(overall.averageDurationSeconds, 285);
  const multipleStat = overall.formatStats.find((f) => f.type === 'multiple');
  assert.equal(multipleStat?.accuracy, 0);
  assert.equal(multipleStat?.correct, 0);
  assert.equal(multipleStat?.wrong, 2);
  assert.equal(multipleStat?.empty, 0);
  assert.match(overall.narrative.headline, /Keseluruhan hasil tryout.*25 \/ 100/);
  assert.ok(overall.narrative.findings.some((l) => l.includes('4 menit 45 detik')));
  assert.ok(overall.narrative.recommendations.some((l) => l.includes('Fungsi linear')));

  const detail = describeAttempt(sample, 'Surya DS', null);
  assert.equal(detail.durationSeconds, 285);
  assert.match(detail.narrative.headline, /Surya DS.*25 \/ 100/);
  assert.ok(detail.narrative.findings.some((l) => l.includes('PG Kompleks / MCMA')));
});

test('domainBreakdown groups SMP Matematika sub-materi into Bilangan, Aljabar, Geometri dan Pengukuran, and Data dan Peluang', () => {
  assert.equal(classifyTopicDomain('Pecahan dan persentase', 'Matematika'), 'Bilangan');
  assert.equal(classifyTopicDomain('Fungsi linear', 'Matematika'), 'Aljabar');
  assert.equal(classifyTopicDomain('Volume bangun ruang', 'Matematika'), 'Geometri dan Pengukuran');
  assert.equal(classifyTopicDomain('Interpretasi dan perbandingan data', 'Matematika'), 'Data dan Peluang');

  const domains = domainBreakdown([
    { topic: 'Pecahan dan persentase', status: 'wrong' },
    { topic: 'Kelipatan persekutuan terkecil', status: 'correct' },
    { topic: 'Fungsi linear', status: 'wrong' },
    { topic: 'Teorema Pythagoras', status: 'correct' },
    { topic: 'Interpretasi dan perbandingan data', status: 'wrong' },
  ], 'Matematika');
  assert.deepEqual(domains.map((d) => [d.domain, d.correct, d.total, d.subtopics.length]), [
    ['Bilangan', 1, 2, 2],
    ['Aljabar', 0, 1, 1],
    ['Geometri dan Pengukuran', 1, 1, 1],
    ['Data dan Peluang', 0, 1, 1],
  ]);
});

test('competencyBreakdown maps sub-elements, exact question numbers, and descriptive Indonesian analysis', () => {
  const groups = competencyBreakdown([
    { number: 1, topic: 'Pecahan dan persentase', status: 'wrong' },
    { number: 2, topic: 'Pecahan dan persentase', status: 'wrong' },
    { number: 13, topic: 'Kelipatan persekutuan terkecil', status: 'correct' },
    { number: 7, topic: 'Fungsi linear', status: 'wrong' },
    { number: 27, topic: 'Interpretasi dan perbandingan data', status: 'correct' },
  ], 'Matematika');

  const bilangan = groups.find((g) => g.domain === 'Bilangan');
  assert.ok(bilangan);
  assert.equal(bilangan.subelements[0].subelement, 'Bilangan Real');
  assert.deepEqual(bilangan.subelements[0].questionNumbers, [1, 2, 13]);
  assert.match(bilangan.subelements[0].analysisText, /no\. 13/);
  assert.match(bilangan.subelements[0].analysisText, /no\. 1, 2/);

  const aljabar = groups.find((g) => g.domain === 'Aljabar');
  const fungsi = aljabar?.subelements.find((s) => s.subelement === 'Fungsi');
  assert.ok(fungsi);
  assert.match(fungsi.analysisText, /Belum dikuasai.*no\. 7/);

  const dataGroup = groups.find((g) => g.domain === 'Data dan Peluang');
  assert.ok(dataGroup);
  assert.deepEqual(dataGroup.subelements.map((s) => s.subelement), ['Data', 'Peluang']);
  assert.match(dataGroup.subelements[0].analysisText, /Sudah dikuasai penuh.*no\. 27/);
  assert.equal(dataGroup.subelements[1].total, 0);
  assert.match(dataGroup.subelements[1].analysisText, /Belum ada soal yang diujikan/);

  // Verify all 4 Elemen & 10 official Erlangga TKA SMP sub-elements are always present for Matematika
  const totalOfficial = groups.reduce((sum, g) => sum + g.subelements.length, 0);
  assert.equal(totalOfficial, OFFICIAL_MATH_FRAMEWORK.length);
  assert.equal(totalOfficial, 10);

  // Verify tricky Erlangga PDF sub-element classifications (no misclassifications!)
  assert.equal(classifyCompetency('Jaring-jaring bangun ruang', 'Matematika').subelement, 'Objek Geometri');
  assert.equal(classifyCompetency('Kesebangunan bangun datar', 'Matematika').subelement, 'Objek Geometri');
  assert.equal(classifyCompetency('Luas dan keliling segitiga', 'Matematika').subelement, 'Pengukuran');
  assert.equal(classifyCompetency('Frekuensi relatif kejadian tunggal', 'Matematika').subelement, 'Peluang');
  assert.equal(classifyCompetency('Peluang kejadian tunggal', 'Matematika').subelement, 'Peluang');
  assert.equal(classifyCompetency('Perbandingan senilai dan berbalik nilai', 'Matematika').subelement, 'Bilangan Real');
  assert.equal(classifyCompetency('Perbandingan ukuran pemusatan data', 'Matematika').subelement, 'Data');
});

test('admin PDF reports render valid multi-section PDFs for both individual student and group analysis', async () => {
  const sampleItems = Array.from({ length: 30 }, (_, idx) => ({
    number: idx + 1,
    type: idx < 12 ? 'single' : idx < 21 ? 'multiple' : 'category',
    topic: ['Pecahan dan persentase', 'Fungsi linear', 'Volume bangun ruang', 'Interpretasi dan perbandingan data'][idx % 4],
    status: idx % 3 === 0 ? 'correct' : idx % 5 === 0 ? 'empty' : 'wrong',
  }));
  const attemptPdfBytes = await buildAdminAttemptReport({
    studentName: 'Surya DS',
    studentEmail: 'surya@example.com',
    cycleName: 'Tryout TKA Desember',
    attempt: {
      id: 'att-1',
      user_id: 'u-1',
      title: 'Matematika — Paket 01',
      subject: 'Matematika',
      phase: 'awal',
      started_at: '2026-12-18T07:00:00Z',
      finished_at: '2026-12-18T07:45:00Z',
      finish_reason: 'manual',
      result: sampleItems,
    },
    comparison: { awal: 33, akhir: 73, change: 40 },
  });
  const studentDoc = await PDFDocument.load(attemptPdfBytes);
  assert.match(studentDoc.getTitle() ?? '', /Surya DS/);
  assert.ok(studentDoc.getPageCount() >= 2);

  const analysis = analyzeOutcomes([
    {
      id: 'att-1',
      user_id: 'u-1',
      title: 'Matematika — Paket 01',
      subject: 'Matematika',
      phase: 'awal',
      started_at: '2026-12-18T07:00:00Z',
      finished_at: '2026-12-18T07:45:00Z',
      finish_reason: 'manual',
      result: sampleItems,
    },
  ], 'Matematika · Desember 2026');
  const groupPdfBytes = await buildAdminGroupReport({
    subject: 'Matematika',
    monthLabel: 'Desember 2026',
    phaseLabel: 'Keseluruhan (Awal & Akhir)',
    participation: { totalRegistered: 1, paired: 0, awalOnly: 1, akhirOnly: 0, neither: 0 },
    analysis,
    studentRows: [
      { name: 'Surya DS', cycleName: 'Tryout TKA Desember', awalLabel: '33 / 100 (10/30)', akhirLabel: 'Belum mulai', changeLabel: '-' },
    ],
  });
  const groupDoc = await PDFDocument.load(groupPdfBytes);
  assert.match(groupDoc.getTitle() ?? '', /Matematika/);
  assert.ok(groupDoc.getPageCount() >= 2);
  assert.equal(pdfFilenameSlug('Surya DS — Kelas 9A!'), 'surya-ds-kelas-9a');
  assert.equal(formatPdfPercent(22.22222222222222), '22,22%');
  assert.equal(formatPdfPercent(33.333333333333336), '33,33%');
  assert.equal(formatPdfPercent(25), '25%');
});

test('audit fixes: topicBreakdown prioritizes 0/3 over 0/1, competency analysis cites only missed question numbers, and narrative handles ties & singular grammar', () => {
  const items = [
    { number: 1, type: 'single', topic: 'Bentuk aljabar', status: 'wrong' },
    { number: 2, type: 'single', topic: 'Volume bangun ruang', status: 'wrong' },
    { number: 3, type: 'single', topic: 'Volume bangun ruang', status: 'wrong' },
    { number: 4, type: 'single', topic: 'Volume bangun ruang', status: 'wrong' },
    { number: 5, type: 'multiple', topic: 'Barisan dan deret', status: 'correct' },
    { number: 6, type: 'multiple', topic: 'Barisan dan deret', status: 'wrong' },
    { number: 7, type: 'category', topic: 'Kelipatan persekutuan terkecil', status: 'correct' },
    { number: 8, type: 'category', topic: 'Pecahan dan persentase', status: 'wrong' },
  ];

  // 1) Volume bangun ruang (0/3) must rank before Bentuk aljabar (0/1) and Pecahan (0/1)
  const topics = topicBreakdown(items, 'Matematika');
  assert.equal(topics[0].name, 'Volume bangun ruang');
  assert.equal(topics[0].review, 3);

  // 2) Barisan dan deret (1/2: #5 correct, #6 wrong) must ONLY cite #6 under "perlu penguatan", and #5 under "Sudah tepat"
  const comps = competencyBreakdown(items, 'Matematika');
  const aljabar = comps.find((g) => g.domain === 'Aljabar');
  const barisan = aljabar?.subelements.find((s) => s.subelement === 'Barisan dan Deret');
  assert.ok(barisan);
  assert.match(barisan.analysisText, /Sudah tepat pada no\. 5/);
  assert.match(barisan.analysisText, /perlu penguatan pada Barisan dan deret \(no\. 6\)/);
  assert.doesNotMatch(barisan.analysisText, /perlu penguatan.*no\. 5/);

  // 3) Single mastered topic uses "yaitu" (not "antara lain"), and tied lowest formats (multiple & category at 50% vs single at 0%)
  const desc = describeAttempt({
    id: 'a-audit', user_id: 'u-1', title: 'Paket 01', subject: 'Matematika', phase: 'awal',
    started_at: '2026-12-20T05:00:00Z', finished_at: '2026-12-20T05:30:00Z', finish_reason: 'manual',
    result: items,
  }, 'Budi');
  assert.ok(desc.narrative.findings.some((f) => f.includes('1 topik sudah tuntas 100%, yaitu Kelipatan persekutuan terkecil.')));

  // Tied lowest format test (multiple & category both 0%)
  const tiedDesc = describeAttempt({
    id: 'a-tie', user_id: 'u-1', title: 'Paket 01', subject: 'Matematika', phase: 'awal',
    started_at: '2026-12-20T05:00:00Z', finished_at: '2026-12-20T05:30:00Z', finish_reason: 'manual',
    result: [
      { number: 1, type: 'single', topic: 'Bilangan', status: 'correct' },
      { number: 2, type: 'multiple', topic: 'Aljabar', status: 'wrong' },
      { number: 3, type: 'category', topic: 'Geometri', status: 'wrong' },
    ],
  }, 'Budi');
  assert.ok(tiedDesc.narrative.recommendations.some((r) => r.includes('PG Kompleks / MCMA dan PG Kompleks Kategori')));
});
