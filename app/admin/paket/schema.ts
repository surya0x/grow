import { validImageId } from "../../../lib/question-image.ts";
import type { ExamItem } from "@/app/murid/tryout/exam-data";
import { subjects } from "../jadwal/dates.ts";

export const MAX_IMPORT_BYTES = 512 * 1024;
const ITEM_COUNT = 30;
const packageFields = ["id", "title", "subject", "duration_minutes", "items"];
const itemFields = ["number", "type", "topic", "prompt", "stimulus", "imageId", "options", "key", "explanation"];

type Item = ExamItem & { key: number[]; explanation: string };
type ImportedPackage = {
  id: string;
  title: string;
  subject: (typeof subjects)[number];
  duration_minutes: number;
  items: Item[];
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max && value.trim() !== "" && !value.includes("\u0000") && value.isWellFormed();
}

function index(value: unknown, size: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < size;
}

export function validatePackage(raw: string): ImportedPackage | string {
  let value: unknown;
  try {
    value = JSON.parse(raw.trim());
  } catch {
    return "JSON tidak valid. Periksa tanda kutip, koma, serta kurung buka dan tutup.";
  }
  if (!record(value) || Object.keys(value).some((field) => !packageFields.includes(field))) {
    return "Objek paket hanya boleh berisi id, title, subject, duration_minutes, dan items.";
  }
  const { id, title, subject, duration_minutes, items } = value;
  if (!text(id, 80) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return "ID paket harus berupa huruf kecil, angka, atau tanda hubung (maksimal 80 karakter).";
  if (!text(title, 120)) return "Judul paket wajib diisi (maksimal 120 karakter).";
  if (subject !== subjects[0] && subject !== subjects[1]) return "Mata pelajaran harus Matematika atau Bahasa Indonesia.";
  if (!index(duration_minutes, 181) || duration_minutes === 0) return "Durasi harus berupa bilangan bulat antara 1 dan 180 menit.";
  if (!Array.isArray(items) || items.length !== ITEM_COUNT) return `Paket harus memuat tepat ${ITEM_COUNT} soal.`;

  const validated: Item[] = [];
  const formats = new Set<string>();
  const fingerprints = new Set<string>();
  for (const [i, item] of items.entries()) {
    const label = `Soal ${i + 1}:`;
    if (!record(item) || Object.keys(item).some((field) => !itemFields.includes(field))) return `${label} format objek soal tidak sesuai templat.`;
    const { number, type, topic, prompt, stimulus, imageId, options, key, explanation } = item;
    if (number !== i + 1) return `${label} number harus ${i + 1}. Urutkan nomor dari 1 sampai ${ITEM_COUNT}.`;
    if (type !== "single" && type !== "multiple" && type !== "category") return `${label} type harus single, multiple, atau category.`;
    if (!text(topic, 120)) return `${label} tag topik wajib diisi (maksimal 120 karakter).`;
    if (!text(prompt, 4000)) return `${label} pertanyaan wajib diisi (maksimal 4.000 karakter).`;
    if (!text(explanation, 8000)) return `${label} pembahasan wajib diisi (maksimal 8.000 karakter).`;
    if (imageId !== undefined && !validImageId(imageId)) return `${label} ID gambar tidak valid.`;
    if (stimulus !== undefined && !text(stimulus, 12000)) return `${label} stimulus harus berupa teks yang tidak kosong (maksimal 12.000 karakter). Hapus kolom ini jika tidak diperlukan.`;
    if (!Array.isArray(options) || options.length < 2 || options.length > 10 || !options.every((option): option is string => text(option, 1500))) {
      return `${label} isi 2–10 opsi atau pernyataan yang tidak kosong (maksimal 1.500 karakter per opsi).`;
    }
    const normalizedOptions = options.map((option) => option.trim().toLowerCase().replace(/\s+/g, " "));
    if (new Set(normalizedOptions).size !== options.length) return `${label} opsi atau pernyataan tidak boleh berulang.`;
    if (type === "category") {
      if (!Array.isArray(key) || key.length !== options.length || !key.every((entry) => index(entry, 2))) {
        return `${label} isi satu kunci 0 (Benar) atau 1 (Salah) untuk setiap pernyataan, sesuai urutan.`;
      }
    } else if (!Array.isArray(key) || !key.length || (type === "single" && key.length !== 1) ||
      !key.every((entry) => index(entry, options.length)) || new Set(key).size !== key.length) {
      return `${label} kunci harus berupa indeks opsi yang valid dan tidak berulang, mulai dari 0${type === "single" ? ", tepat satu indeks" : ""}.`;
    }
    const fingerprint = JSON.stringify([prompt.trim().toLowerCase().replace(/\s+/g, " "), normalizedOptions.sort()]);
    if (fingerprints.has(fingerprint)) return `${label} pertanyaan dan opsi mengulang soal lain dalam paket.`;
    fingerprints.add(fingerprint);
    formats.add(type);
    validated.push({
      number, type, topic: topic.trim(), prompt: prompt.trim(),
      ...(imageId === undefined ? {} : { imageId }),
      ...(stimulus === undefined ? {} : { stimulus: stimulus.trim() }),
      options: options.map((option) => option.trim()), key, explanation: explanation.trim(),
    });
  }
  if (formats.size !== 3) return "Paket harus mencakup pilihan ganda, PG kompleks, dan PG kompleks kategori.";
  return { id, title: title.trim(), subject, duration_minutes, items: validated };
}
