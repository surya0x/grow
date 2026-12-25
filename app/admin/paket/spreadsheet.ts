import type { ExamItem } from "@/app/murid/tryout/exam-data";
import type { subjects } from "../jadwal/dates.ts";
import { validatePackage } from "./schema.ts";

export type QuestionType = ExamItem["type"];
export type Subject = (typeof subjects)[number];

export type DraftItem = {
  number: number;
  type: QuestionType;
  topic: string;
  stimulus: string;
  imageId?: string;
  prompt: string;
  options: string[];
  key: number[];
  explanation: string;
};

export type PackageMeta = {
  id: string;
  title: string;
  subject: Subject;
  duration_minutes: number;
};

export type PackageBlueprint = {
  id: string;
  title: string;
  subject: string;
  duration_minutes: number;
  slots: { number: number; type: QuestionType; topic: string }[];
};

export const QUESTION_COUNT = 30;
export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;

export const TYPE_LABELS: Record<QuestionType, string> = {
  single: "Pilihan Ganda",
  multiple: "PG Kompleks",
  category: "Kategori",
};

export function slugifyPackageId(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function createEmptyDraftItem(number: number, type: QuestionType = "single", topic = ""): DraftItem {
  if (type === "category") {
    return {
      number,
      type,
      topic,
      stimulus: "",
      prompt: "",
      options: ["", "", ""],
      key: [0, 1, 0],
      explanation: "",
    };
  }
  return {
    number,
    type,
    topic,
    stimulus: "",
    prompt: "",
    options: ["", "", "", ""],
    key: type === "single" ? [0] : [0, 1],
    explanation: "",
  };
}

export function createEmptyDraftItems(blueprint?: PackageBlueprint): DraftItem[] {
  if (blueprint && blueprint.slots.length === QUESTION_COUNT) {
    return blueprint.slots.map((slot, i) => createEmptyDraftItem(i + 1, slot.type, slot.topic));
  }
  return Array.from({ length: QUESTION_COUNT }, (_, i) => {
    const number = i + 1;
    const type: QuestionType = number <= 18 ? "single" : number <= 24 ? "multiple" : "category";
    return createEmptyDraftItem(number, type, "");
  });
}

export function validateDraftItem(item: DraftItem): string | null {
  if (!item.topic.trim()) return "Topik belum diisi.";
  if (!item.prompt.trim()) return "Pertanyaan belum diisi.";
  const cleaned = item.options.map((o) => o.trim());
  if (cleaned.length < 2 || cleaned.length > 10) return "Isi antara 2 sampai 10 opsi/pernyataan.";
  if (cleaned.some((o) => !o)) return "Semua opsi/pernyataan yang ditampilkan harus diisi.";
  const norm = cleaned.map((o) => o.toLowerCase().replace(/\s+/g, " "));
  if (new Set(norm).size !== norm.length) return "Ada opsi atau pernyataan yang duplikat.";
  if (item.type === "single") {
    if (item.key.length !== 1 || item.key[0] < 0 || item.key[0] >= cleaned.length) {
      return "Pilih tepat 1 kunci jawaban.";
    }
  } else if (item.type === "multiple") {
    if (item.key.length < 1 || item.key.some((k) => k < 0 || k >= cleaned.length)) {
      return "Pilih minimal 1 kunci jawaban.";
    }
  } else {
    if (item.key.length !== cleaned.length || item.key.some((k) => k !== 0 && k !== 1)) {
      return "Tentukan Benar/Salah untuk setiap pernyataan.";
    }
  }
  if (!item.explanation.trim()) return "Pembahasan belum diisi.";
  return null;
}

export function draftToPackageObject(meta: PackageMeta, items: DraftItem[]) {
  return {
    id: meta.id.trim(),
    title: meta.title.trim(),
    subject: meta.subject,
    duration_minutes: Math.round(Number(meta.duration_minutes)),
    items: items.map((item, i) => ({
      number: i + 1,
      type: item.type,
      topic: item.topic.trim(),
      ...(item.stimulus.trim() ? { stimulus: item.stimulus.trim() } : {}),
      imageId: item.imageId,
      prompt: item.prompt.trim(),
      options: item.options.map((o) => o.trim()),
      key: item.type === "category" ? item.key.slice(0, item.options.length) : [...new Set(item.key)].sort((a, b) => a - b),
      explanation: item.explanation.trim(),
    })),
  };
}

export function validateDraftPackage(meta: PackageMeta, items: DraftItem[]) {
  const raw = JSON.stringify(draftToPackageObject(meta, items));
  return { raw, result: validatePackage(raw) };
}

/* ---------- CSV parser (supports comma and semicolon delimiters, quoted multiline) ---------- */

function detectDelimiter(text: string): "," | ";" {
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') { i++; continue; }
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === "\n" || ch === "\r") break;
      if (ch === ",") commas++;
      if (ch === ";") semicolons++;
    }
  }
  return semicolons > commas ? ";" : ",";
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/* ---------- Spreadsheet row parser (shared by .xlsx and .csv) ---------- */

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeHeader(value: unknown): string {
  return cellText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseType(raw: string): QuestionType | null {
  const norm = raw.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (["single", "pilihan ganda", "pg", "pilihan ganda biasa", "pilihan tunggal"].includes(norm)) return "single";
  if (["multiple", "pg kompleks", "pg kompleks mcma", "mcma", "pilihan ganda kompleks", "kompleks"].includes(norm)) return "multiple";
  if (["category", "kategori", "pg kompleks kategori", "benar salah", "benar atau salah", "bs"].includes(norm)) return "category";
  return null;
}

function parseLetterOrIndex(token: string, optionCount: number): number | null {
  const clean = token.trim().toUpperCase();
  if (!clean) return null;
  const letterIdx = OPTION_LETTERS.indexOf(clean as (typeof OPTION_LETTERS)[number]);
  if (letterIdx >= 0 && letterIdx < optionCount) return letterIdx;
  if (/^[1-9]0?$/.test(clean)) {
    const oneBased = Number(clean) - 1;
    if (oneBased >= 0 && oneBased < optionCount) return oneBased;
  }
  return null;
}

function parseKey(type: QuestionType, raw: string, optionCount: number): number[] | string {
  const trimmed = raw.trim();
  if (!trimmed) return "Kunci jawaban belum diisi.";

  // Allow raw JSON array as fallback (e.g. "[0, 2]")
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const arr = JSON.parse(trimmed);
      if (Array.isArray(arr) && arr.every((v) => typeof v === "number" && Number.isInteger(v))) {
        if (type === "category") {
          if (arr.length === optionCount && arr.every((v) => v === 0 || v === 1)) return arr;
          return `Kunci kategori harus berisi ${optionCount} nilai Benar/Salah.`;
        }
        if (arr.every((v) => v >= 0 && v < optionCount)) {
          if (type === "single" && arr.length === 1) return arr;
          if (type === "multiple" && arr.length >= 1) return [...new Set(arr)].sort((a, b) => a - b);
        }
      }
    } catch {
      // fall through to human-friendly parsing
    }
  }

  const tokens = trimmed.split(/[,;/|]+/).map((t) => t.trim()).filter(Boolean);
  if (type === "category") {
    const parsed: number[] = [];
    for (const token of tokens) {
      const lower = token.toLowerCase();
      if (["benar", "b", "ya", "true", "t", "sesuai", "0"].includes(lower)) parsed.push(0);
      else if (["salah", "s", "tidak", "false", "f", "tidak sesuai", "1"].includes(lower)) parsed.push(1);
      else return `Nilai kunci kategori "${token}" tidak dikenali. Gunakan Benar atau Salah (atau B / S).`;
    }
    if (parsed.length !== optionCount) {
      return `Kunci kategori harus memiliki ${optionCount} nilai (sesuai jumlah pernyataan), tetapi tertulis ${parsed.length}.`;
    }
    return parsed;
  }

  const maxLetter = OPTION_LETTERS[optionCount - 1] ?? "D";
  const indices: number[] = [];
  for (const token of tokens) {
    const idx = parseLetterOrIndex(token, optionCount);
    if (idx === null) {
      return `Kunci "${token}" tidak valid. Gunakan huruf opsi A–${maxLetter}.`;
    }
    indices.push(idx);
  }
  const unique = [...new Set(indices)].sort((a, b) => a - b);
  if (type === "single" && unique.length !== 1) {
    return `Pilihan Ganda harus memiliki tepat satu kunci jawaban (misal: A).`;
  }
  if (unique.length === 0) return "Kunci jawaban belum diisi.";
  return unique;
}

export type SpreadsheetParseResult = {
  items: DraftItem[];
  errors: string[];
};

export function parseSpreadsheetRows(rows: unknown[][]): SpreadsheetParseResult {
  const nonEmpty = rows.filter((row) => row.some((cell) => cellText(cell) !== ""));
  if (nonEmpty.length < 2) {
    return {
      items: [],
      errors: ["Berkas tidak berisi baris soal. Pastikan baris pertama adalah judul kolom dan diikuti 30 baris soal."],
    };
  }

  const headers = nonEmpty[0].map(normalizeHeader);
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const colNumber = findCol(["nomor", "no", "number", "no_soal"]);
  const colType = findCol(["bentuk", "bentuk_soal", "tipe", "tipe_soal", "jenis", "type"]);
  const colTopic = findCol(["topik", "materi", "topic"]);
  const colStimulus = findCol(["stimulus", "bacaan", "wacana", "teks_pendukung"]);
  const colPrompt = findCol(["pertanyaan", "soal", "prompt", "teks_soal"]);
  const colKey = findCol(["kunci", "kunci_jawaban", "jawaban", "key"]);
  const colExplanation = findCol(["pembahasan", "penjelasan", "explanation"]);

  const optionCols: number[] = [];
  for (let i = 0; i < OPTION_LETTERS.length; i++) {
    const letter = OPTION_LETTERS[i].toLowerCase();
    const num = String(i + 1);
    const idx = findCol([`opsi_${letter}`, `pilihan_${letter}`, `pernyataan_${letter}`, `opsi_${num}`, `pilihan_${num}`, letter]);
    if (idx >= 0) optionCols.push(idx);
  }

  const missingHeaders: string[] = [];
  if (colType < 0) missingHeaders.push("bentuk");
  if (colTopic < 0) missingHeaders.push("topik");
  if (colPrompt < 0) missingHeaders.push("pertanyaan");
  if (optionCols.length < 2) missingHeaders.push("opsi_a, opsi_b, ...");
  if (colKey < 0) missingHeaders.push("kunci");
  if (colExplanation < 0) missingHeaders.push("pembahasan");

  if (missingHeaders.length > 0) {
    return {
      items: [],
      errors: [`Kolom wajib tidak ditemukan: ${missingHeaders.join(", ")}. Gunakan templat resmi di atas.`],
    };
  }

  const items: DraftItem[] = [];
  const errors: string[] = [];

  for (let r = 1; r < nonEmpty.length; r++) {
    const row = nonEmpty[r];
    const excelRow = r + 1;
    const rawNum = colNumber >= 0 ? cellText(row[colNumber]) : String(r);
    const number = /^\d+$/.test(rawNum) ? Number(rawNum) : r;
    const rawType = cellText(row[colType]);
    const type = parseType(rawType);
    const topic = cellText(row[colTopic]);
    const stimulus = colStimulus >= 0 ? cellText(row[colStimulus]) : "";
    const prompt = cellText(row[colPrompt]);
    const options = optionCols.map((c) => cellText(row[c])).filter((o) => o !== "");
    const rawKey = cellText(row[colKey]);
    const explanation = cellText(row[colExplanation]);

    const resolvedType: QuestionType = type ?? "single";
    if (!type) {
      errors.push(`Baris ${excelRow} (Soal ${number}): Bentuk "${rawType || "(kosong)"}" tidak dikenali. Isi Pilihan Ganda, PG Kompleks, atau Kategori.`);
    }
    const parsedKey = options.length >= 2 ? parseKey(resolvedType, rawKey, options.length) : "Isi minimal 2 opsi jawaban.";
    let key: number[];
    if (typeof parsedKey === "string") {
      errors.push(`Baris ${excelRow} (Soal ${number}): ${parsedKey}`);
      key = resolvedType === "category" ? options.map(() => 0) : [0];
    } else {
      key = parsedKey;
    }

    const draft: DraftItem = {
      number,
      type: resolvedType,
      topic,
      stimulus,
      prompt,
      options: options.length >= 2 ? options : ["", ""],
      key,
      explanation,
    };

    const itemErr = validateDraftItem(draft);
    if (itemErr && typeof parsedKey !== "string") {
      errors.push(`Baris ${excelRow} (Soal ${number}): ${itemErr}`);
    }
    items.push(draft);
  }

  if (items.length !== QUESTION_COUNT) {
    errors.unshift(`Ditemukan ${items.length} soal, sedangkan satu paket harus memuat tepat ${QUESTION_COUNT} soal.`);
  }

  return { items, errors };
}

/* ---------- Template generators (.xlsx & .csv) ---------- */

export const TEMPLATE_HEADERS = [
  "nomor",
  "bentuk",
  "topik",
  "stimulus",
  "pertanyaan",
  "opsi_a",
  "opsi_b",
  "opsi_c",
  "opsi_d",
  "opsi_e",
  "kunci",
  "pembahasan",
] as const;

export type TemplateRow = {
  nomor: number;
  bentuk: string;
  topik: string;
  stimulus: string;
  pertanyaan: string;
  opsi_a: string;
  opsi_b: string;
  opsi_c: string;
  opsi_d: string;
  opsi_e: string;
  kunci: string;
  pembahasan: string;
};

export function buildTemplateRows(blueprint?: PackageBlueprint): TemplateRow[] {
  const slots = blueprint && blueprint.slots.length === QUESTION_COUNT
    ? blueprint.slots
    : Array.from({ length: QUESTION_COUNT }, (_, i) => ({
        number: i + 1,
        type: (i < 18 ? "single" : i < 24 ? "multiple" : "category") as QuestionType,
        topic: i === 0 ? "Pecahan dan persentase" : i === 1 ? "Bentuk aljabar" : i === 2 ? "Objek geometri" : i === 29 ? "Peluang kejadian tunggal" : "",
      }));

  return slots.map((slot, i) => {
    const bentuk = TYPE_LABELS[slot.type];
    // Give clean examples on the first row of each question type if no blueprint is used
    if (!blueprint && i === 0) {
      return {
        nomor: 1,
        bentuk: "Pilihan Ganda",
        topik: "Pecahan dan persentase",
        stimulus: "",
        pertanyaan: "Contoh: Harga buku Rp40.000 mendapat diskon 25%. Berapa harga setelah diskon?",
        opsi_a: "Rp30.000",
        opsi_b: "Rp32.000",
        opsi_c: "Rp35.000",
        opsi_d: "Rp37.500",
        opsi_e: "",
        kunci: "A",
        pembahasan: "Diskon 25% dari Rp40.000 adalah Rp10.000, sehingga harga akhir Rp30.000.",
      };
    }
    if (!blueprint && i === 18) {
      return {
        nomor: 19,
        bentuk: "PG Kompleks",
        topik: "Faktorisasi prima bilangan asli",
        stimulus: "",
        pertanyaan: "Contoh: Pilih semua bilangan yang merupakan faktor dari 12.",
        opsi_a: "3",
        opsi_b: "5",
        opsi_c: "6",
        opsi_d: "8",
        opsi_e: "",
        kunci: "A, C",
        pembahasan: "12 habis dibagi 3 dan 6, tetapi tidak habis dibagi 5 maupun 8.",
      };
    }
    if (!blueprint && i === 24) {
      return {
        nomor: 25,
        bentuk: "Kategori",
        topik: "Keliling dan luas bangun datar",
        stimulus: "Sebuah persegi panjang memiliki panjang 8 cm dan lebar 5 cm.",
        pertanyaan: "Tentukan apakah setiap pernyataan berikut Benar atau Salah.",
        opsi_a: "Keliling persegi panjang adalah 26 cm.",
        opsi_b: "Luas persegi panjang adalah 45 cm².",
        opsi_c: "Panjang diagonalnya lebih dari 9 cm.",
        opsi_d: "",
        opsi_e: "",
        kunci: "Benar, Salah, Benar",
        pembahasan: "Keliling = 2(8+5) = 26 cm (Benar); Luas = 40 cm² (Salah); Diagonal = √89 ≈ 9,43 cm (Benar).",
      };
    }
    return {
      nomor: slot.number,
      bentuk,
      topik: slot.topic,
      stimulus: "",
      pertanyaan: "",
      opsi_a: "",
      opsi_b: "",
      opsi_c: "",
      opsi_d: "",
      opsi_e: "",
      kunci: slot.type === "single" ? "" : slot.type === "multiple" ? "" : "",
      pembahasan: "",
    };
  });
}

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\r\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsvTemplate(blueprint?: PackageBlueprint): string {
  const rows = buildTemplateRows(blueprint);
  const lines = [
    TEMPLATE_HEADERS.join(","),
    ...rows.map((r) => TEMPLATE_HEADERS.map((h) => csvEscape(r[h])).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
