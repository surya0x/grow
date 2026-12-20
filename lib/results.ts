export const FORMATS = {
  single: "Pilihan Ganda",
  multiple: "PG Kompleks / MCMA",
  category: "PG Kompleks Kategori",
};

export type QuestionFormat = keyof typeof FORMATS;

export type ResultItem = {
  topic: string;
  status: "correct" | "wrong" | "empty";
  type?: QuestionFormat;
  number?: number;
};

export type Tally = { correct: number; total: number };

export function score({ correct, total }: Tally) {
  return total ? Math.round((100 * correct) / total) : 0;
}

function scoreItems(items: ResultItem[]) {
  let correct = 0;
  let hasAnswered = false;
  for (const { status } of items) {
    if (status !== "empty") hasAnswered = true;
    if (status === "correct") correct++;
  }
  return { score: score({ correct, total: items.length }), hasAnswered };
}

type WeakTopic = { name: string; review: number; total: number };
export type ResultSummary = { score: number; hasAnswered: boolean; weakTopics: WeakTopic[] };

export function summarize(items: ResultItem[]): ResultSummary {
  const summary = scoreItems(items);
  const weakTopics: WeakTopic[] = [];
  if (!summary.hasAnswered) return { ...summary, weakTopics };

  const topics = new Map<string, WeakTopic>();
  for (const { topic, status } of items) {
    let tally = topics.get(topic);
    if (!tally) {
      tally = { name: topic, review: 0, total: 0 };
      topics.set(topic, tally);
    }
    tally.total++;
    if (status !== "correct") tally.review++;
  }
  for (const topic of topics.values()) {
    if (topic.review > 0) weakTopics.push(topic);
  }
  weakTopics.sort((a, b) => b.review * a.total - a.review * b.total || a.name.localeCompare(b.name, "id"));
  return { ...summary, weakTopics };
}

export function topicHeading({ weakTopics, hasAnswered }: ResultSummary) {
  return hasAnswered ? `${weakTopics.length} topik yang perlu dipelajari lagi` : "Topik yang perlu dipelajari lagi";
}

export function topicReviewLabel({ review, total }: WeakTopic) {
  return `${review} dari ${total} soal perlu diulang`;
}

export function noWeakTopics(hasAnswered: boolean) {
  return hasAnswered ? "Semua soal dijawab dengan benar."
    : "Belum ada soal terjawab lengkap untuk menentukan topik yang perlu diulang.";
}

export const PHASE_LABELS = { awal: "Tryout Awal", akhir: "Tryout Akhir" } as const;
export type CyclePhase = keyof typeof PHASE_LABELS;
export type CycleComparison = {
  awal: number | null;
  akhir: number | null;
  change: number | null;
};

function comparableResult(items: ResultItem[] | undefined) {
  if (!items) return null;
  const result = scoreItems(items);
  return result.hasAnswered ? result.score : null;
}

export function compareCycle(awalItems: ResultItem[] | undefined, akhirItems: ResultItem[] | undefined): CycleComparison {
  const awal = comparableResult(awalItems);
  const akhir = comparableResult(akhirItems);
  return { awal, akhir, change: awal === null || akhir === null ? null : akhir - awal };
}

export function comparisonScore(points: number | null) {
  return points === null ? "Belum lengkap" : `${points} / 100`;
}

export function comparisonChange(change: number | null) {
  return change === null ? "Belum lengkap" : `${change > 0 ? "+" : ""}${change} poin persentase`;
}

export const COMPARISON_REQUIREMENT =
  "Perbandingan memerlukan kedua tryout selesai dengan setidaknya satu soal terjawab lengkap di masing-masing tryout.";

const displayDate = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const reportMonth = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

export function monthLabel(date: string) {
  return reportMonth.format(new Date(date));
}

export function dateLabel(date: string) {
  return `${displayDate.format(new Date(date))} WIB`;
}

export type CompletedResult = {
  id: string;
  title: string;
  subject: string;
  phase: CyclePhase | null;
  finished_at: string;
  result: ResultItem[];
};

export type TopicBreakdown = {
  name: string;
  domain: string;
  correct: number;
  wrong: number;
  empty: number;
  review: number;
  total: number;
  accuracy: number;
};

export type DomainBreakdown = {
  domain: string;
  correct: number;
  wrong: number;
  empty: number;
  review: number;
  total: number;
  accuracy: number;
  subtopics: TopicBreakdown[];
};

export type CompetencySpec = {
  domain: string;
  subelement: string;
  competency: string;
};

export type QuestionRef = {
  number: number;
  topic: string;
  status: "correct" | "wrong" | "empty";
};

export type SubTopicDetail = {
  name: string;
  correct: number;
  wrong: number;
  empty: number;
  total: number;
  accuracy: number;
  numbers: number[];
  correctNumbers: number[];
  reviewNumbers: number[];
};

export type SubElementAnalysis = {
  domain: string;
  subelement: string;
  competency: string;
  correct: number;
  wrong: number;
  empty: number;
  review: number;
  total: number;
  accuracy: number;
  questions: QuestionRef[];
  questionNumbers: number[];
  subtopics: SubTopicDetail[];
  analysisText: string;
};

export type DomainCompetencyGroup = {
  domain: string;
  correct: number;
  wrong: number;
  empty: number;
  review: number;
  total: number;
  accuracy: number;
  subelements: SubElementAnalysis[];
};

const MATH_SPECS = {
  bilanganReal: {
    domain: "Bilangan",
    subelement: "Bilangan Real",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada perbandingan & sifat-sifat bilangan, operasi aritmetika, estimasi/perkiraan hasil perhitungan, faktorisasi prima bilangan asli, rasio (skala, proporsi, laju perubahan), serta perbandingan senilai dan berbalik nilai.",
  },
  persamaanLinear: {
    domain: "Aljabar",
    subelement: "Persamaan dan Pertidaksamaan Linear",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada persamaan linear satu variabel, pertidaksamaan linear satu variabel, dan sistem persamaan linear dua variabel.",
  },
  bentukAljabar: {
    domain: "Aljabar",
    subelement: "Bentuk Aljabar",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada bentuk aljabar dan sifat-sifat operasinya (komutatif, asosiatif, dan distributif).",
  },
  fungsi: {
    domain: "Aljabar",
    subelement: "Fungsi",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada relasi dan fungsi (domain, kodomain, range), serta penyajiannya.",
  },
  barisanDeret: {
    domain: "Aljabar",
    subelement: "Barisan dan Deret",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada barisan berhingga bilangan dan deret berhingga bilangan.",
  },
  objekGeometri: {
    domain: "Geometri dan Pengukuran",
    subelement: "Objek Geometri",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada hubungan antar-sudut (dua garis berpotongan dan garis sejajar dipotong transversal termasuk sudut dalam segitiga), Teorema Pythagoras, kekongruenan dan kesebangunan bangun datar, serta jaring-jaring bangun ruang (prisma, tabung, limas, dan kerucut).",
  },
  transformasiGeometri: {
    domain: "Geometri dan Pengukuran",
    subelement: "Transformasi Geometri",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada transformasi tunggal (refleksi, translasi, rotasi, dan dilatasi) terhadap titik, garis, dan bangun datar pada bidang.",
  },
  pengukuran: {
    domain: "Geometri dan Pengukuran",
    subelement: "Pengukuran",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada keliling dan luas bangun datar (daerah segi banyak, lingkaran, dan gabungannya) serta luas permukaan dan volume bangun ruang (prisma, limas, dan bola).",
  },
  data: {
    domain: "Data dan Peluang",
    subelement: "Data",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada perumusan pertanyaan, penyajian & penginterpretasian data, penentuan/penaksiran rerata (mean), median, modus, jangkauan (range), serta perbandingan ukuran pemusatan dan penyebaran beberapa kelompok data.",
  },
  peluang: {
    domain: "Data dan Peluang",
    subelement: "Peluang",
    competency:
      "Memahami, mengaplikasikan, dan bernalar pada peluang dan frekuensi relatif dari kejadian tunggal.",
  },
} as const satisfies Record<string, CompetencySpec>;

export const OFFICIAL_MATH_FRAMEWORK: CompetencySpec[] = [
  MATH_SPECS.bilanganReal,
  MATH_SPECS.persamaanLinear,
  MATH_SPECS.bentukAljabar,
  MATH_SPECS.fungsi,
  MATH_SPECS.barisanDeret,
  MATH_SPECS.objekGeometri,
  MATH_SPECS.transformasiGeometri,
  MATH_SPECS.pengukuran,
  MATH_SPECS.data,
  MATH_SPECS.peluang,
];

const COMPETENCY_RULES: { subject: "math" | "indo"; pattern: RegExp; spec: CompetencySpec }[] = [
  // 4. Data dan Peluang (checked before Bilangan so "perbandingan data" / "frekuensi relatif" never fall into Bilangan)
  {
    subject: "math",
    pattern: /\b(peluang|probabilitas|frekuensi relatif|frekuensi harapan|kejadian tunggal|ruang sampel|titik sampel|kemungkinan|dadu|koin)\b/i,
    spec: MATH_SPECS.peluang,
  },
  {
    subject: "math",
    pattern: /\b(data|statistika|rata-rata|rerata|mean|median|modus|jangkauan|kuartil|diagram|grafik|tabel|interpretasi|penginterpretasian|penyajian|pemusatan|penyebaran|perumusan pertanyaan|penaksiran)\b/i,
    spec: MATH_SPECS.data,
  },
  // 3. Geometri dan Pengukuran
  {
    subject: "math",
    pattern: /\b(transformasi|refleksi|translasi|rotasi|dilatasi|pencerminan|pergeseran|perputaran)\b/i,
    spec: MATH_SPECS.transformasiGeometri,
  },
  // Unambiguous Objek Geometri terms checked BEFORE Pengukuran so "Jaring-jaring bangun ruang" and "Kesebangunan bangun datar" map to Objek Geometri
  {
    subject: "math",
    pattern: /\b(jaring-jaring|kesebangunan|kekongruenan|sebangun|kongruen|pythagoras|transversal|antar-sudut|garis sejajar|berpotongan)\b/i,
    spec: MATH_SPECS.objekGeometri,
  },
  {
    subject: "math",
    pattern: /\b(luas|keliling|volume|pengukuran|permukaan|kapasitas|segi banyak)\b/i,
    spec: MATH_SPECS.pengukuran,
  },
  {
    subject: "math",
    pattern: /\b(sudut|segitiga|geometri|garis|bangun datar|bangun ruang|kubus|balok|tabung|kerucut|bola|prisma|limas|lingkaran)\b/i,
    spec: MATH_SPECS.objekGeometri,
  },
  // 2. Aljabar
  {
    subject: "math",
    pattern: /\b(barisan|deret|pola bilangan|suku ke-n)\b/i,
    spec: MATH_SPECS.barisanDeret,
  },
  {
    subject: "math",
    pattern: /\b(fungsi|relasi|domain|kodomain|range|gradien|korespondensi|pemetaan)\b/i,
    spec: MATH_SPECS.fungsi,
  },
  {
    subject: "math",
    pattern: /\b(persamaan|pertidaksamaan|spldv|plsv|ptlsv)\b/i,
    spec: MATH_SPECS.persamaanLinear,
  },
  {
    subject: "math",
    pattern: /\b(aljabar|variabel|komutatif|asosiatif|distributif|koefisien|konstanta|pemfaktoran)\b/i,
    spec: MATH_SPECS.bentukAljabar,
  },
  // 1. Bilangan
  {
    subject: "math",
    pattern: /\b(bilangan|pecahan|persen|persentase|rasio|perbandingan|skala|proporsi|laju perubahan|senilai|berbalik nilai|kelipatan|kpk|fpb|faktor|faktorisasi|pangkat|akar|estimasi|perkiraan|aritmetika|diskon|bunga|desimal|bulat)\b/i,
    spec: MATH_SPECS.bilanganReal,
  },
  // Bahasa Indonesia
  {
    subject: "indo",
    pattern: /\b(tekstual|tersurat|ide pokok|informasi|kalimat utama|kosakata|makna kata|ringkasan)\b/i,
    spec: {
      domain: "Pemahaman Tekstual",
      subelement: "Pemahaman Tekstual",
      competency: "Mengidentifikasi informasi tersurat, ide pokok, makna kosakata, dan ringkasan isi teks secara tepat.",
    },
  },
  {
    subject: "indo",
    pattern: /\b(inferensial|tersirat|simpulan|menyimpulkan|implikasi|hubungan|sebab|akibat|prediksi)\b/i,
    spec: {
      domain: "Pemahaman Inferensial",
      subelement: "Pemahaman Inferensial",
      competency: "Menyimpulkan informasi tersirat, hubungan sebab-akibat, serta memprediksi lanjutan gagasan berdasarkan teks.",
    },
  },
  {
    subject: "indo",
    pattern: /\b(evaluasi|apresiasi|menilai|kritis|sikap|amanat|nilai|gaya bahasa|ketepatan|relevansi)\b/i,
    spec: {
      domain: "Evaluasi dan Apresiasi",
      subelement: "Evaluasi dan Apresiasi",
      competency: "Menilai ketepatan informasi, relevansi argumen, gaya bahasa, serta mengapresiasi nilai dan amanat teks.",
    },
  },
];

const DOMAIN_ORDER = [
  "Bilangan",
  "Aljabar",
  "Geometri dan Pengukuran",
  "Data dan Peluang",
  "Pemahaman Tekstual",
  "Pemahaman Inferensial",
  "Evaluasi dan Apresiasi",
];

const SUBELEMENT_ORDER = [
  "Bilangan Real",
  "Persamaan dan Pertidaksamaan Linear",
  "Bentuk Aljabar",
  "Fungsi",
  "Barisan dan Deret",
  "Objek Geometri",
  "Transformasi Geometri",
  "Pengukuran",
  "Data",
  "Peluang",
  "Pemahaman Tekstual",
  "Pemahaman Inferensial",
  "Evaluasi dan Apresiasi",
];

export function classifyCompetency(topic: string, subject?: string): CompetencySpec {
  const clean = topic.trim();
  const ordered = subject === "Bahasa Indonesia"
    ? [...COMPETENCY_RULES.filter((r) => r.subject === "indo"), ...COMPETENCY_RULES.filter((r) => r.subject === "math")]
    : [...COMPETENCY_RULES.filter((r) => r.subject === "math"), ...COMPETENCY_RULES.filter((r) => r.subject === "indo")];
  for (const rule of ordered) {
    if (rule.pattern.test(clean)) return rule.spec;
  }
  return {
    domain: "Materi Lainnya",
    subelement: clean || "Umum",
    competency: `Memahami, mengaplikasikan, dan bernalar pada materi ${clean || "terkait"}.`,
  };
}

export function classifyTopicDomain(topic: string, subject?: string): string {
  return classifyCompetency(topic, subject).domain;
}

export function countStatuses(items: ResultItem[]) {
  let correct = 0;
  let wrong = 0;
  let empty = 0;
  for (const { status } of items) {
    if (status === "correct") correct++;
    else if (status === "wrong") wrong++;
    else empty++;
  }
  return { correct, wrong, empty, total: items.length, hasAnswered: correct + wrong > 0 };
}

export function topicBreakdown(items: ResultItem[], subject?: string): TopicBreakdown[] {
  const map = new Map<string, TopicBreakdown>();
  for (const { topic, status } of items) {
    let entry = map.get(topic);
    if (!entry) {
      entry = {
        name: topic,
        domain: classifyTopicDomain(topic, subject),
        correct: 0,
        wrong: 0,
        empty: 0,
        review: 0,
        total: 0,
        accuracy: 0,
      };
      map.set(topic, entry);
    }
    entry.total++;
    if (status === "correct") entry.correct++;
    else {
      entry.review++;
      if (status === "wrong") entry.wrong++;
      else entry.empty++;
    }
  }
  const list = Array.from(map.values(), (entry) => ({
    ...entry,
    accuracy: entry.total ? (100 * entry.correct) / entry.total : 0,
  }));
  list.sort((a, b) => b.review * a.total - a.review * b.total || b.review - a.review || a.name.localeCompare(b.name, "id"));
  return list;
}

export function domainBreakdown(items: ResultItem[], subject?: string): DomainBreakdown[] {
  const subtopics = topicBreakdown(items, subject);
  const byDomain = new Map<string, DomainBreakdown>();
  for (const sub of subtopics) {
    let group = byDomain.get(sub.domain);
    if (!group) {
      group = {
        domain: sub.domain,
        correct: 0,
        wrong: 0,
        empty: 0,
        review: 0,
        total: 0,
        accuracy: 0,
        subtopics: [],
      };
      byDomain.set(sub.domain, group);
    }
    group.correct += sub.correct;
    group.wrong += sub.wrong;
    group.empty += sub.empty;
    group.review += sub.review;
    group.total += sub.total;
    group.subtopics.push(sub);
  }
  const groups = Array.from(byDomain.values(), (g) => ({
    ...g,
    accuracy: g.total ? (100 * g.correct) / g.total : 0,
  }));
  groups.sort((a, b) => {
    const ai = DOMAIN_ORDER.indexOf(a.domain);
    const bi = DOMAIN_ORDER.indexOf(b.domain);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    return a.domain.localeCompare(b.domain, "id");
  });
  return groups;
}

function formatNumberList(numbers: number[]): string {
  const unique = [...new Set(numbers)].sort((a, b) => a - b);
  return unique.length ? `no. ${unique.join(", ")}` : "";
}

function describeSubElement(entry: {
  subelement: string;
  correct: number;
  wrong: number;
  empty: number;
  total: number;
  accuracy: number;
  subtopics: SubTopicDetail[];
}): string {
  const pctNum = Math.round(entry.accuracy);
  if (entry.total === 0) return "Belum ada soal yang diujikan pada sub-elemen ini dalam paket tryout ini.";
  if (entry.correct === entry.total) {
    const mastered = entry.subtopics.map((s) => `${s.name} (${formatNumberList(s.correctNumbers)})`);
    return `Sudah dikuasai penuh (${entry.correct}/${entry.total} benar · 100%) pada ${joinList(mastered)}.`;
  }
  const masteredSubs = entry.subtopics.filter((s) => s.correct === s.total);
  const weakSubs = entry.subtopics
    .filter((s) => s.correct < s.total)
    .sort((a, b) => a.accuracy - b.accuracy || (b.wrong + b.empty) - (a.wrong + a.empty) || a.name.localeCompare(b.name, "id"));
  const weakDesc = weakSubs.map((s) => {
    const missedList = formatNumberList(s.reviewNumbers);
    return missedList ? `${s.name} (${missedList})` : s.name;
  });

  if (entry.correct === 0) {
    const reason = entry.empty === entry.total
      ? "belum terjawab lengkap"
      : entry.empty > 0
        ? `${entry.wrong} salah dan ${entry.empty} kosong`
        : "masih salah";
    return `Belum dikuasai (0/${entry.total} benar · 0%). Seluruh soal pada ${joinList(weakDesc)} ${reason} dan menjadi prioritas pendampingan.`;
  }

  const allCorrectNums = entry.subtopics.flatMap((s) => s.correctNumbers);
  const goodPart = masteredSubs.length > 0
    ? `Sudah tuntas pada ${joinList(masteredSubs.map((s) => `${s.name} (${formatNumberList(s.correctNumbers)})`))}`
    : allCorrectNums.length > 0
      ? `Sudah tepat pada ${formatNumberList(allCorrectNums)} (${entry.correct}/${entry.total} benar)`
      : `Sebagian soal sudah tepat (${entry.correct}/${entry.total} benar)`;
  return `Dikuasai sebagian (${pctNum}% · ${entry.correct}/${entry.total} benar). ${goodPart}, namun perlu penguatan pada ${joinList(weakDesc)}.`;
}

export function competencyBreakdown(items: ResultItem[], subject?: string): DomainCompetencyGroup[] {
  const subMap = new Map<
    string,
    {
      spec: CompetencySpec;
      correct: number;
      wrong: number;
      empty: number;
      review: number;
      total: number;
      questions: QuestionRef[];
      subtopicMap: Map<string, { name: string; correct: number; wrong: number; empty: number; total: number; numbers: Set<number>; correctNumbers: Set<number>; reviewNumbers: Set<number> }>;
    }
  >();

  // Always include all 10 official TKA SMP Matematika sub-elements (including Peluang under Data dan Peluang)
  if (items.length > 0 && subject !== "Bahasa Indonesia") {
    for (const spec of OFFICIAL_MATH_FRAMEWORK) {
      const key = `${spec.domain}::${spec.subelement}`;
      subMap.set(key, {
        spec,
        correct: 0,
        wrong: 0,
        empty: 0,
        review: 0,
        total: 0,
        questions: [],
        subtopicMap: new Map(),
      });
    }
  }

  items.forEach((item, index) => {
    const num = item.number ?? index + 1;
    const spec = classifyCompetency(item.topic, subject);
    const key = `${spec.domain}::${spec.subelement}`;
    let entry = subMap.get(key);
    if (!entry) {
      entry = {
        spec,
        correct: 0,
        wrong: 0,
        empty: 0,
        review: 0,
        total: 0,
        questions: [],
        subtopicMap: new Map(),
      };
      subMap.set(key, entry);
    }
    entry.total++;
    if (item.status === "correct") entry.correct++;
    else {
      entry.review++;
      if (item.status === "wrong") entry.wrong++;
      else entry.empty++;
    }
    entry.questions.push({ number: num, topic: item.topic, status: item.status });

    let st = entry.subtopicMap.get(item.topic);
    if (!st) {
      st = { name: item.topic, correct: 0, wrong: 0, empty: 0, total: 0, numbers: new Set(), correctNumbers: new Set(), reviewNumbers: new Set() };
      entry.subtopicMap.set(item.topic, st);
    }
    st.total++;
    if (item.status === "correct") {
      st.correct++;
      st.correctNumbers.add(num);
    } else {
      st.reviewNumbers.add(num);
      if (item.status === "wrong") st.wrong++;
      else st.empty++;
    }
    st.numbers.add(num);
  });

  const byDomain = new Map<string, DomainCompetencyGroup>();
  for (const entry of subMap.values()) {
    const subtopics: SubTopicDetail[] = Array.from(entry.subtopicMap.values(), (st) => ({
      name: st.name,
      correct: st.correct,
      wrong: st.wrong,
      empty: st.empty,
      total: st.total,
      accuracy: st.total ? (100 * st.correct) / st.total : 0,
      numbers: [...st.numbers].sort((a, b) => a - b),
      correctNumbers: [...st.correctNumbers].sort((a, b) => a - b),
      reviewNumbers: [...st.reviewNumbers].sort((a, b) => a - b),
    })).sort((a, b) => (a.numbers[0] ?? 999) - (b.numbers[0] ?? 999));

    const accuracy = entry.total ? (100 * entry.correct) / entry.total : 0;
    const questions = [...entry.questions].sort((a, b) => a.number - b.number);
    const questionNumbers = [...new Set(questions.map((q) => q.number))].sort((a, b) => a - b);

    const subAnalysis: SubElementAnalysis = {
      domain: entry.spec.domain,
      subelement: entry.spec.subelement,
      competency: entry.spec.competency,
      correct: entry.correct,
      wrong: entry.wrong,
      empty: entry.empty,
      review: entry.review,
      total: entry.total,
      accuracy,
      questions,
      questionNumbers,
      subtopics,
      analysisText: describeSubElement({
        subelement: entry.spec.subelement,
        correct: entry.correct,
        wrong: entry.wrong,
        empty: entry.empty,
        total: entry.total,
        accuracy,
        subtopics,
      }),
    };

    let group = byDomain.get(entry.spec.domain);
    if (!group) {
      group = {
        domain: entry.spec.domain,
        correct: 0,
        wrong: 0,
        empty: 0,
        review: 0,
        total: 0,
        accuracy: 0,
        subelements: [],
      };
      byDomain.set(entry.spec.domain, group);
    }
    group.correct += subAnalysis.correct;
    group.wrong += subAnalysis.wrong;
    group.empty += subAnalysis.empty;
    group.review += subAnalysis.review;
    group.total += subAnalysis.total;
    group.subelements.push(subAnalysis);
  }

  const result = Array.from(byDomain.values(), (g) => {
    g.accuracy = g.total ? (100 * g.correct) / g.total : 0;
    g.subelements.sort((a, b) => {
      const ai = SUBELEMENT_ORDER.indexOf(a.subelement);
      const bi = SUBELEMENT_ORDER.indexOf(b.subelement);
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      return a.subelement.localeCompare(b.subelement, "id");
    });
    return g;
  });

  result.sort((a, b) => {
    const ai = DOMAIN_ORDER.indexOf(a.domain);
    const bi = DOMAIN_ORDER.indexOf(b.domain);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    return a.domain.localeCompare(b.domain, "id");
  });
  return result;
}

export type PhaseSummary = {
  count: number;
  average: number;
  topics: { topic: string; correct: number; total: number; accuracy: number }[];
};

export function phaseAggregate(results: ResultItem[][]): PhaseSummary | null {
  const eligible = results.filter((items) => items.some((it) => it.status !== "empty"));
  if (!eligible.length) return null;
  let scoreSum = 0;
  const topics = new Map<string, { topic: string; correct: number; total: number }>();
  for (const items of eligible) {
    const counts = countStatuses(items);
    scoreSum += counts.total ? (100 * counts.correct) / counts.total : 0;
    for (const { topic, status } of items) {
      let entry = topics.get(topic);
      if (!entry) {
        entry = { topic, correct: 0, total: 0 };
        topics.set(topic, entry);
      }
      entry.total++;
      if (status === "correct") entry.correct++;
    }
  }
  return {
    count: eligible.length,
    average: scoreSum / eligible.length,
    topics: Array.from(topics.values(), (t) => ({
      ...t,
      accuracy: t.total ? (100 * t.correct) / t.total : 0,
    })).sort((a, b) => a.topic.localeCompare(b.topic, "id")),
  };
}

export type OutcomeSample = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  phase: CyclePhase | null;
  started_at?: string;
  finished_at: string;
  finish_reason?: "manual" | "expired" | null;
  result: ResultItem[];
};

export type TopicStat = {
  topic: string;
  correct: number;
  review: number;
  total: number;
  accuracy: number;
};

export type FormatStat = {
  type: QuestionFormat;
  label: string;
  correct: number;
  wrong: number;
  empty: number;
  total: number;
  accuracy: number;
};

export type ScoreBucket = {
  key: "high" | "good" | "mid" | "low";
  label: string;
  range: string;
  count: number;
  share: number;
};

export type AttemptInsight = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  phase: CyclePhase | null;
  score: number;
  weakCount: number;
  finished_at: string;
};

export type DescriptiveInsight = {
  headline: string;
  findings: string[];
  recommendations: string[];
};

export type ResultAnalysis = {
  totalAttempts: number;
  uniqueStudents: number;
  average: number;
  highest: number;
  lowest: number;
  awalAverage: number | null;
  awalCount: number;
  akhirAverage: number | null;
  akhirCount: number;
  averageDurationSeconds: number | null;
  emptyRate: number;
  formatStats: FormatStat[];
  domains: DomainBreakdown[];
  competencies: DomainCompetencyGroup[];
  buckets: ScoreBucket[];
  weakestTopics: TopicStat[];
  strongestTopics: TopicStat[];
  needsAttention: AttemptInsight[];
  narrative: DescriptiveInsight;
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
  if (mins > 0) return secs > 0 ? `${mins} menit ${secs} detik` : `${mins} menit`;
  return `${secs} detik`;
}

function scoreCategoryLabel(points: number): string {
  if (points >= 80) return "sangat baik";
  if (points >= 60) return "baik";
  if (points >= 40) return "perlu latihan lanjutan";
  return "perlu pendampingan intensif";
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, dan ${items[items.length - 1]}`;
}

function buildNarrative(params: {
  scopeLabel: string;
  totalAttempts: number;
  uniqueStudents: number;
  average: number;
  awalAverage: number | null;
  awalCount: number;
  akhirAverage: number | null;
  akhirCount: number;
  averageDurationSeconds: number | null;
  totalQuestions: number;
  emptyCount: number;
  formatStats: FormatStat[];
  weakestTopics: TopicStat[];
  strongestTopics: TopicStat[];
}): DescriptiveInsight {
  const {
    scopeLabel, totalAttempts, uniqueStudents, average, awalAverage, awalCount,
    akhirAverage, akhirCount, averageDurationSeconds, totalQuestions, emptyCount,
    formatStats, weakestTopics, strongestTopics,
  } = params;
  const tier = scoreCategoryLabel(average);
  const headline = `${scopeLabel} mencatat rata-rata skor ${average} / 100 (${tier}) dari ${totalAttempts} hasil selesai oleh ${uniqueStudents} murid.`;

  const findings: string[] = [];
  const recommendations: string[] = [];

  if (awalAverage !== null && akhirAverage !== null) {
    const diff = akhirAverage - awalAverage;
    const trend = diff > 0 ? `naik +${diff} poin` : diff < 0 ? `turun ${diff} poin` : "tetap sama";
    findings.push(`Perbandingan keseluruhan fase menunjukkan rata-rata Tryout Akhir (${akhirAverage}/100 dari ${akhirCount} hasil) ${trend} dibanding Tryout Awal (${awalAverage}/100 dari ${awalCount} hasil).`);
  } else if (awalAverage !== null) {
    findings.push(`Saat ini baru tersedia hasil Tryout Awal (${awalCount} hasil, rata-rata ${awalAverage}/100); perbandingan perkembangan akan otomatis terhitung setelah Tryout Akhir diselesaikan.`);
  } else if (akhirAverage !== null) {
    findings.push(`Data yang masuk berasal dari Tryout Akhir (${akhirCount} hasil, rata-rata ${akhirAverage}/100).`);
  }

  const avgQ = totalAttempts ? totalQuestions / totalAttempts : 30;
  const emptyPct = totalQuestions ? Math.round((100 * emptyCount) / totalQuestions) : 0;
  if (averageDurationSeconds !== null) {
    const secPerQ = avgQ ? Math.round(averageDurationSeconds / avgQ) : 0;
    if (averageDurationSeconds < 600 && average < 50) {
      findings.push(`Rata-rata durasi pengerjaan hanya ${formatDuration(averageDurationSeconds)} (~${secPerQ} detik/soal) dengan ${emptyPct}% soal kosong — tempo ini terlalu singkat dan mengindikasikan pengerjaan tergesa-gesa atau tebakan cepat.`);
      recommendations.push("Latih manajemen waktu agar murid membaca stimulus dengan cermat dan meninjau ulang jawaban sebelum mengumpulkan.");
    } else if (emptyPct >= 20) {
      findings.push(`Rata-rata durasi pengerjaan ${formatDuration(averageDurationSeconds)}, namun masih terdapat ${emptyPct}% soal yang tidak terjawab lengkap.`);
      recommendations.push("Biasakan strategi pengerjaan bertahap (kerjakan soal mudah dahulu dan tandai soal sulit) agar tidak banyak soal terlewat.");
    } else {
      findings.push(`Rata-rata durasi pengerjaan ${formatDuration(averageDurationSeconds)} (~${secPerQ} detik/soal) dengan tingkat soal kosong ${emptyPct}%.`);
    }
  } else if (emptyPct >= 20) {
    findings.push(`Terdapat ${emptyPct}% soal yang dibiarkan kosong atau belum terjawab lengkap.`);
    recommendations.push("Dorong murid mengisi seluruh soal, termasuk melengkapi setiap pernyataan pada soal Kategori.");
  }

  if (formatStats.length > 0) {
    const byAcc = [...formatStats].sort((a, b) => a.accuracy - b.accuracy);
    const minAcc = byAcc[0].accuracy;
    const hardestList = byAcc.filter((f) => Math.abs(f.accuracy - minAcc) < 0.01);
    const hardestNames = joinList(hardestList.map((f) => f.label));
    const summaryParts = formatStats.map((f) => `${f.label} ${Math.round(f.accuracy)}% (${f.correct}/${f.total})`);
    findings.push(`Berdasarkan bentuk soal, akurasi tercatat pada ${summaryParts.join(", ")} — bentuk tersulit saat ini adalah ${hardestNames}.`);
    if (minAcc < 60) {
      recommendations.push(`Perbanyak latihan khusus pada bentuk ${hardestNames} (saat ini ${Math.round(minAcc)}% benar), terutama ketelitian verifikasi tiap opsi/pernyataan.`);
    }
  }

  if (weakestTopics.length > 0) {
    const topWeak = weakestTopics.slice(0, 3).map((t) => `${t.topic} (${Math.round(t.accuracy)}%)`);
    findings.push(`Materi yang paling banyak perlu diulang adalah ${joinList(topWeak)}.`);
    recommendations.push(`Prioritaskan sesi remedi dan pembahasan terarah pada ${joinList(weakestTopics.slice(0, 3).map((t) => t.topic))}.`);
  }

  if (strongestTopics.length > 0 && strongestTopics[0].accuracy >= 50) {
    const topStrong = strongestTopics.filter((t) => t.accuracy >= 50).slice(0, 2).map((t) => `${t.topic} (${Math.round(t.accuracy)}%)`);
    findings.push(`Penguasaan terbaik terlihat pada materi ${joinList(topStrong)}.`);
  }

  if (recommendations.length === 0) {
    recommendations.push("Pertahankan konsistensi latihan dan jadwalkan paket evaluasi berikutnya untuk memantau retensi materi.");
  }

  return { headline, findings, recommendations };
}

export function analyzeOutcomes(outcomes: OutcomeSample[], scopeLabel = "Keseluruhan hasil tryout"): ResultAnalysis | null {
  const eligible = outcomes.filter((o) => o.result.some((it) => it.status !== "empty"));
  if (!eligible.length) return null;

  const students = new Set<string>();
  const topicMap = new Map<string, { topic: string; correct: number; review: number; total: number }>();
  const formatMap = new Map<QuestionFormat, { correct: number; wrong: number; empty: number; total: number }>();
  const bucketCounts = { high: 0, good: 0, mid: 0, low: 0 };
  let sum = 0;
  let highest = -1;
  let lowest = 101;
  let awalSum = 0;
  let awalCount = 0;
  let akhirSum = 0;
  let akhirCount = 0;
  let durationSum = 0;
  let durationCount = 0;
  let totalQuestions = 0;
  let emptyCount = 0;
  const insights: AttemptInsight[] = [];

  for (const item of eligible) {
    students.add(item.user_id);
    const s = summarize(item.result);
    sum += s.score;
    if (s.score > highest) highest = s.score;
    if (s.score < lowest) lowest = s.score;
    if (item.phase === "awal") { awalSum += s.score; awalCount++; }
    if (item.phase === "akhir") { akhirSum += s.score; akhirCount++; }

    if (item.started_at && item.finished_at) {
      const dur = (Date.parse(item.finished_at) - Date.parse(item.started_at)) / 1000;
      if (Number.isFinite(dur) && dur > 0) {
        durationSum += dur;
        durationCount++;
      }
    }

    if (s.score >= 80) bucketCounts.high++;
    else if (s.score >= 60) bucketCounts.good++;
    else if (s.score >= 40) bucketCounts.mid++;
    else bucketCounts.low++;

    insights.push({
      id: item.id,
      user_id: item.user_id,
      title: item.title,
      subject: item.subject,
      phase: item.phase,
      score: s.score,
      weakCount: s.weakTopics.length,
      finished_at: item.finished_at,
    });

    for (const q of item.result) {
      totalQuestions++;
      if (q.status === "empty") emptyCount++;
      let entry = topicMap.get(q.topic);
      if (!entry) {
        entry = { topic: q.topic, correct: 0, review: 0, total: 0 };
        topicMap.set(q.topic, entry);
      }
      entry.total++;
      if (q.status === "correct") entry.correct++;
      else entry.review++;

      if (q.type && Object.hasOwn(FORMATS, q.type)) {
        let f = formatMap.get(q.type);
        if (!f) {
          f = { correct: 0, wrong: 0, empty: 0, total: 0 };
          formatMap.set(q.type, f);
        }
        f.total++;
        if (q.status === "correct") f.correct++;
        else if (q.status === "wrong") f.wrong++;
        else f.empty++;
      }
    }
  }

  const allTopics: TopicStat[] = Array.from(topicMap.values(), (t) => ({
    ...t,
    accuracy: t.total ? (100 * t.correct) / t.total : 0,
  }));

  const weakestTopics = [...allTopics]
    .filter((t) => t.review > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.review - a.review || a.topic.localeCompare(b.topic, "id"))
    .slice(0, 5);

  const strongestTopics = [...allTopics]
    .filter((t) => t.correct > 0)
    .sort((a, b) => b.accuracy - a.accuracy || b.correct - a.correct || a.topic.localeCompare(b.topic, "id"))
    .slice(0, 5);

  const formatOrder: QuestionFormat[] = ["single", "multiple", "category"];
  const formatStats: FormatStat[] = formatOrder
    .filter((type) => formatMap.has(type))
    .map((type) => {
      const stat = formatMap.get(type)!;
      return {
        type,
        label: FORMATS[type],
        correct: stat.correct,
        wrong: stat.wrong,
        empty: stat.empty,
        total: stat.total,
        accuracy: stat.total ? (100 * stat.correct) / stat.total : 0,
      };
    });

  const totalAttempts = eligible.length;
  const average = Math.round(sum / totalAttempts);
  const awalAverage = awalCount ? Math.round(awalSum / awalCount) : null;
  const akhirAverage = akhirCount ? Math.round(akhirSum / akhirCount) : null;
  const averageDurationSeconds = durationCount ? Math.round(durationSum / durationCount) : null;
  const emptyRate = totalQuestions ? (100 * emptyCount) / totalQuestions : 0;

  const buckets: ScoreBucket[] = [
    { key: "high", label: "Sangat baik", range: "80 – 100", count: bucketCounts.high, share: (100 * bucketCounts.high) / totalAttempts },
    { key: "good", label: "Baik", range: "60 – 79", count: bucketCounts.good, share: (100 * bucketCounts.good) / totalAttempts },
    { key: "mid", label: "Perlu latihan", range: "40 – 59", count: bucketCounts.mid, share: (100 * bucketCounts.mid) / totalAttempts },
    { key: "low", label: "Perlu pendampingan", range: "0 – 39", count: bucketCounts.low, share: (100 * bucketCounts.low) / totalAttempts },
  ];

  const latestByStudent = new Map<string, AttemptInsight>();
  for (const ins of [...insights].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at))) {
    if (!latestByStudent.has(ins.user_id)) latestByStudent.set(ins.user_id, ins);
  }
  const needsAttention = Array.from(latestByStudent.values())
    .sort((a, b) => a.score - b.score || b.weakCount - a.weakCount)
    .slice(0, 5);

  const allItems = eligible.flatMap((e) => e.result.map((q, idx) => ({ ...q, number: q.number ?? idx + 1 })));
  const subjectsUsed = new Set(eligible.map((e) => e.subject));
  const singleSubject = subjectsUsed.size === 1 ? [...subjectsUsed][0] : undefined;
  const domains = domainBreakdown(allItems, singleSubject);
  const competencies = competencyBreakdown(allItems, singleSubject);

  const narrative = buildNarrative({
    scopeLabel,
    totalAttempts,
    uniqueStudents: students.size,
    average,
    awalAverage,
    awalCount,
    akhirAverage,
    akhirCount,
    averageDurationSeconds,
    totalQuestions,
    emptyCount,
    formatStats,
    weakestTopics,
    strongestTopics,
  });

  return {
    totalAttempts,
    uniqueStudents: students.size,
    average,
    highest,
    lowest,
    awalAverage,
    awalCount,
    akhirAverage,
    akhirCount,
    averageDurationSeconds,
    emptyRate,
    formatStats,
    domains,
    competencies,
    buckets,
    weakestTopics,
    strongestTopics,
    needsAttention,
    narrative,
  };
}

export function describeAttempt(
  sample: OutcomeSample,
  studentName: string,
  comparison: CycleComparison | null = null,
) {
  const counts = countStatuses(sample.result);
  const points = score({ correct: counts.correct, total: counts.total });
  const topics = topicBreakdown(sample.result, sample.subject);
  const weak = topics.filter((t) => t.review > 0);
  const mastered = topics.filter((t) => t.review === 0);
  const durationSeconds = sample.started_at
    ? Math.max(0, Math.round((Date.parse(sample.finished_at) - Date.parse(sample.started_at)) / 1000))
    : null;

  const formatMap = new Map<QuestionFormat, { correct: number; wrong: number; empty: number; total: number }>();
  for (const q of sample.result) {
    if (!q.type || !Object.hasOwn(FORMATS, q.type)) continue;
    let f = formatMap.get(q.type);
    if (!f) { f = { correct: 0, wrong: 0, empty: 0, total: 0 }; formatMap.set(q.type, f); }
    f.total++;
    if (q.status === "correct") f.correct++;
    else if (q.status === "wrong") f.wrong++;
    else f.empty++;
  }
  const formatOrder: QuestionFormat[] = ["single", "multiple", "category"];
  const formatStats: FormatStat[] = formatOrder
    .filter((type) => formatMap.has(type))
    .map((type) => {
      const stat = formatMap.get(type)!;
      return {
        type,
        label: FORMATS[type],
        correct: stat.correct,
        wrong: stat.wrong,
        empty: stat.empty,
        total: stat.total,
        accuracy: stat.total ? (100 * stat.correct) / stat.total : 0,
      };
    });

  const phaseText = sample.phase ? PHASE_LABELS[sample.phase] : "tryout";
  const headline = !counts.hasAnswered
    ? `${studentName} menyelesaikan ${phaseText} tanpa soal yang terjawab lengkap.`
    : `${studentName} memperoleh skor ${points} / 100 (${scoreCategoryLabel(points)}) pada ${phaseText} dengan ${counts.correct} benar, ${counts.wrong} salah, dan ${counts.empty} kosong.`;

  const findings: string[] = [];
  const recommendations: string[] = [];

  if (durationSeconds !== null) {
    const secPerQ = counts.total ? Math.round(durationSeconds / counts.total) : 0;
    if (durationSeconds < 600 && points < 50 && counts.hasAnswered) {
      findings.push(`Durasi pengerjaan sangat singkat (${formatDuration(durationSeconds)}, rata-rata ~${secPerQ} detik/soal), mengindikasikan pengerjaan tergesa-gesa atau menebak cepat.`);
      recommendations.push("Bimbing murid mengatur tempo pengerjaan agar membaca stimulus dan memeriksa kembali jawaban.");
    } else {
      findings.push(`Selesai dalam ${formatDuration(durationSeconds)} (~${secPerQ} detik/soal)${sample.finish_reason === "expired" ? " karena batas waktu berakhir" : " secara manual"}.`);
    }
  }

  if (comparison && comparison.change !== null) {
    const diff = comparison.change;
    findings.push(`Dibandingkan pasangan fasenya, skor berubah ${diff > 0 ? `+${diff}` : diff} poin persentase (Awal ${comparison.awal}/100 → Akhir ${comparison.akhir}/100).`);
  }

  if (formatStats.length > 0 && counts.hasAnswered) {
    const byAcc = [...formatStats].sort((a, b) => a.accuracy - b.accuracy);
    const minAcc = byAcc[0].accuracy;
    const hardestList = byAcc.filter((f) => Math.abs(f.accuracy - minAcc) < 0.01);
    const hardestNames = joinList(hardestList.map((f) => f.label));
    findings.push(`Capaian per bentuk soal: ${formatStats.map((f) => `${f.label} ${Math.round(f.accuracy)}% (${f.correct}/${f.total})`).join(", ")}.`);
    if (minAcc < 60) {
      recommendations.push(`Latih strategi khusus menjawab ${hardestNames} yang masih ${Math.round(minAcc)}% benar.`);
    }
  }

  if (weak.length > 0 && counts.hasAnswered) {
    const priority = weak.slice(0, 3);
    findings.push(`Terdapat ${weak.length} dari ${topics.length} topik yang perlu diulang; prioritas utama pada ${joinList(priority.map((t) => `${t.name} (${t.correct}/${t.total})`))}.`);
    recommendations.push(`Fokuskan pembahasan ulang pada materi ${joinList(priority.map((t) => t.name))}.`);
  }
  if (mastered.length > 0 && counts.hasAnswered) {
    const connector = mastered.length <= 3 ? "yaitu" : "antara lain";
    findings.push(`${mastered.length} topik sudah tuntas 100%, ${connector} ${joinList(mastered.slice(0, 3).map((t) => t.name))}.`);
  }
  if (recommendations.length === 0) {
    recommendations.push("Pertahankan capaian dan lanjutkan ke paket latihan atau evaluasi tahap berikutnya.");
  }

  return { durationSeconds, formatStats, narrative: { headline, findings, recommendations } };
}
