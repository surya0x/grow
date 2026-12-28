export const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

export const ATTENDANCE = { present: "Hadir", excused: "Izin", absent: "Tanpa kabar" } as const;
export type Attendance = keyof typeof ATTENDANCE;

export const LESSON_STATUS = { scheduled: "Terjadwal", done: "Selesai", cancelled: "Dibatalkan" } as const;
export type LessonStatus = keyof typeof LESSON_STATUS;

const TIME_ZONE = "Asia/Jakarta";
const DAY_MS = 86_400_000;

const rupiahFormat = new Intl.NumberFormat("id-ID");
const dayFormat = new Intl.DateTimeFormat("id-ID", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });
const shortDayFormat = new Intl.DateTimeFormat("id-ID", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("id-ID", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const isoDayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE });

export const thousands = (amount: number) => rupiahFormat.format(amount);
export const rupiah = (amount: number) => `Rp${thousands(amount)}`;
export const dayLabel = (value: string | Date) => dayFormat.format(new Date(value));
export const shortDay = (value: string | Date) => shortDayFormat.format(new Date(value));
export const isoDay = (value: string | Date) => isoDayFormat.format(new Date(value));
export const clock = (value: string | Date) => timeFormat.format(new Date(value)).replace(":", ".");
export const timeRange = (from: string, to: string) => `${clock(from)}–${clock(to)}`;

/** Midnight WIB of a calendar day. */
export const dayStart = (day: string) => new Date(`${day}T00:00:00+07:00`);
export const addDays = (day: string, days: number) => isoDay(new Date(dayStart(day).getTime() + days * DAY_MS));

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = dayStart(value);
  return !Number.isNaN(date.getTime()) && isoDay(date) === value;
}

/** The same weekday in the first week that has not passed yet. */
export function nextWeekly(from: Date, now: Date) {
  const week = 7 * DAY_MS;
  return new Date(from.getTime() + Math.max(1, Math.ceil((now.getTime() - from.getTime()) / week)) * week);
}

export function mondayOf(day: string) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** Indonesian mobile numbers as 62…; null for anything else. */
export function phoneNumber(value: string) {
  const digits = value.replace(/[\s().-]/g, "").replace(/^\+/, "").replace(/^0/, "62");
  return /^62[0-9]{8,13}$/.test(digits) ? digits : null;
}

/** Opens a chat with the text filled in. Without a number WhatsApp asks whom to send it to. */
export const whatsappUrl = (phone: string | null, text: string) =>
  `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;

/** Same child, probably: every word of the shorter name starts a word of the longer one, and one matches in full. */
export function similarName(a: string, b: string) {
  const words = (name: string): string[] => name.normalize("NFKD").toLowerCase().match(/\p{L}+/gu) ?? [];
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.some((word) => word.length > 2 && long.includes(word))
    && short.every((word) => long.some((other) => other.startsWith(word) || word.startsWith(other)));
}

/** Whole rupiah from "600000", "600.000" or "Rp 600.000"; null when it is not an amount. */
export function rupiahAmount(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const digits = value.trim().replace(/^rp\s*/i, "");
  if (!/^(\d{1,9}|\d{1,3}(\.\d{3}){1,2})$/.test(digits)) return null;
  const amount = Number(digits.replaceAll(".", ""));
  return amount <= 100_000_000 ? amount : null;
}

const greeting = (guardian: string) => (guardian ? `Halo ${guardian} 🙏` : "Halo 🙏");

export function tutorLinkText(tutor: string, waiting: number, url: string) {
  const request = waiting ? `ada ${waiting} laporan les yang belum diisi. Mohon diisi di sini` : "ini jadwal mengajar dan formulir laporan les Anda di Grow";
  return `Halo ${tutor}, ${request}:\n${url}\n\nTautan ini khusus untuk Anda dan memuat semua sesi Anda, jadi boleh disimpan. Mohon tidak diteruskan.`;
}

export function recapText(learner: { name: string; guardian_name: string }, url: string) {
  return `${greeting(learner.guardian_name)}\nIni rekap belajar ${learner.name} di Grow Learning Center:\n${url}\n\nTautan ini hanya untuk keluarga ${learner.name}.`;
}

export function tryoutText(learner: { name: string; guardian_name: string }, url: string) {
  return `${greeting(learner.guardian_name)}\nIni tautan tryout ${learner.name} di Grow Learning Center:\n${url}\n\nTidak perlu login. Buka tautan, lalu tekan Masuk. Setelah tryout dimulai, waktunya terus berjalan. Tautan ini khusus untuk ${learner.name}, mohon tidak diteruskan.`;
}

export function reminderText(
  learner: { name: string; guardian_name: string },
  lesson: { subject: string; starts_at: string; ends_at: string; tutor: string; place: string; meeting_url: string | null },
) {
  const where = lesson.meeting_url ? `Tautan kelas: ${lesson.meeting_url}` : lesson.place && `Tempat: ${lesson.place}`;
  return [
    greeting(learner.guardian_name),
    `Mengingatkan jadwal les ${learner.name}:`,
    `${lesson.subject} bersama ${lesson.tutor}`,
    `${dayLabel(lesson.starts_at)}, ${timeRange(lesson.starts_at, lesson.ends_at)} WIB`,
    where,
  ].filter(Boolean).join("\n");
}

export function invoiceText(
  invoice: { number: string; amount: number; due_on: string; sessions: number },
  learner: { name: string; guardian_name: string },
  paymentInfo: string,
  late = false,
) {
  return [
    greeting(learner.guardian_name),
    late ? `Mengingatkan tagihan les ${learner.name} yang sudah lewat jatuh tempo:` : `Berikut tagihan les ${learner.name}:`,
    `${invoice.number} · paket ${invoice.sessions} pertemuan`,
    `Total: ${rupiah(invoice.amount)}`,
    `Jatuh tempo: ${shortDay(dayStart(invoice.due_on))}`,
    paymentInfo && `\nPembayaran:\n${paymentInfo}`,
    late && "\nBila sudah dibayar, mohon kirim buktinya di sini.",
    "\nTerima kasih 😊",
  ].filter(Boolean).join("\n");
}

export function payrollText(tutor: string, month: string, lessons: number, amount: number) {
  return `Halo ${tutor}, honor mengajar ${month}: ${lessons} sesi, total ${rupiah(amount)}. Terima kasih 🙏`;
}
