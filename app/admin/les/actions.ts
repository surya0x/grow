"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ATTENDANCE, isDay, phoneNumber, rupiahAmount, WEEKDAYS } from "@/lib/les";
import { createShareLink, createStudentLink } from "@/lib/share-link";
import { service } from "@/lib/supabase";
import { isCycleId as isId, isMonth, parseWib } from "../jadwal/dates";
import { reportRows } from "./report-rows";

export type FormState = { error?: string; saved?: string };
export type LinkState = { error?: string; url?: string; expiresAt?: string };

const messages: Record<string, string> = {
  "Tutor unavailable": "Tutor tidak ditemukan atau sudah nonaktif.",
  "Learner unavailable": "Murid tidak ditemukan.",
  "Tutor busy": "Tutor sudah mengajar pada waktu ini",
  "Learner busy": "Murid sudah punya kelas pada waktu ini",
  "Outside tutor hours": "Di luar jam tersedia tutor",
  "Invalid lesson time": "Periksa tanggal, jam, durasi, dan jumlah minggu.",
  "Invalid learners": "Pilih 1–30 murid aktif.",
  "Lesson closed": "Status sesi sudah berubah. Muat ulang halaman.",
  "Lesson not started": "Laporan baru bisa diisi setelah kelas dimulai.",
  "Lesson settled": "Sesi ini sudah masuk tagihan atau honor, jadi kehadirannya tidak bisa diubah.",
  "Invalid report": "Isi materi dan kehadiran setiap murid.",
  "Recap not approved": "Periksa dan setujui rekapnya dulu.",
  "Recap changed": "Isi rekap berubah sejak halaman dibuka. Muat ulang dan periksa lagi.",
  "Account unavailable": "Murid atau akun ini sudah terhubung. Muat ulang halaman.",
  "Link target unavailable": "Tautan tidak bisa dibuat untuk data ini.",
  "Invoice closed": "Status tagihan sudah berubah. Muat ulang halaman.",
  "Invalid date": "Tanggal tidak valid atau masih di masa depan.",
  "Payroll changed": "Jumlah honor berubah sejak halaman dibuka. Muat ulang dan periksa lagi.",
  "Entry closed": "Catatan ini sudah dibatalkan.",
};

function failure(scope: string, error: { code?: string; message: string; details?: string | null }): { error: string } {
  if (Object.hasOwn(messages, error.message)) {
    return { error: error.details ? `${messages[error.message]} (${error.details}).` : messages[error.message] };
  }
  if (error.code === "23505" && error.message.includes("learners_user_id")) return { error: "Akun tryout ini sudah terhubung ke murid lain." };
  console.error(scope, error.code || error.message);
  // No database code means no answer: the change may or may not have gone through.
  if (!error.code) return { error: "Database tidak menjawab. Muat ulang halaman dan periksa apakah perubahan sudah tersimpan sebelum mencoba lagi." };
  return { error: "Perubahan tidak dapat disimpan. Periksa isian lalu coba lagi." };
}

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

/** Undefined means the field was filled in but is not a usable number. */
function optionalPhone(form: FormData, name: string) {
  const value = text(form, name);
  return value ? phoneNumber(value) ?? undefined : null;
}

function wholeNumber(form: FormData, name: string, min: number, max: number) {
  const value = text(form, name);
  const number = Number(value);
  return /^\d{1,4}$/.test(value) && number >= min && number <= max ? number : null;
}

// Student pages combine lessons and tryouts, so they live outside /admin/les.
const refresh = () => revalidatePath("/admin", "layout");

export async function saveTutor(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (id !== null && !isId(id)) return { error: messages["Tutor unavailable"] };
  const name = text(form, "name");
  if (!name) return { error: "Isi nama tutor." };
  const phone = optionalPhone(form, "phone");
  if (phone === undefined) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." };
  const fee = rupiahAmount(form.get("fee"));
  if (fee === null) return { error: "Isi honor per sesi dalam rupiah, misalnya 100.000." };

  const hours = [];
  for (const [index, day] of WEEKDAYS.entries()) {
    const opens = text(form, `opens${index + 1}`);
    const closes = text(form, `closes${index + 1}`);
    if (!opens && !closes) continue;
    if (!/^\d{2}:\d{2}$/.test(opens) || !/^\d{2}:\d{2}$/.test(closes) || opens >= closes) {
      return { error: `Periksa jam tersedia hari ${day}.` };
    }
    hours.push({ weekday: index + 1, opens, closes });
  }

  const { data, error } = await service().rpc("save_tutor", {
    p_id: id, p_name: name, p_subjects: text(form, "subjects"), p_phone: phone, p_fee: fee,
    p_active: id === null || form.get("active") === "on", p_hours: hours,
  });
  if (error) return failure("save_tutor", error);
  refresh();
  if (id === null) redirect(`/admin/les/tutor/${data}`);
  return { saved: "Data tutor tersimpan." };
}

export async function saveLearner(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (id !== null && !isId(id)) return { error: messages["Learner unavailable"] };
  const name = text(form, "name");
  if (!name) return { error: "Isi nama murid." };
  const phone = optionalPhone(form, "guardianPhone");
  if (phone === undefined) return { error: "Nomor WhatsApp orang tua tidak valid. Contoh: 081234567890." };
  const sessions = wholeNumber(form, "sessions", 1, 100);
  if (sessions === null) return { error: "Jumlah pertemuan per paket harus 1–100." };
  const price = rupiahAmount(form.get("price"));
  if (price === null) return { error: "Isi harga paket dalam rupiah, misalnya 600.000." };
  const billAt = form.get("billAt");
  if (billAt !== "start" && billAt !== "end") return { error: "Pilih kapan tagihan terbit." };
  const user = text(form, "user");
  if (user && !isId(user)) return { error: "Akun tryout tidak valid." };

  const { data, error } = await service().rpc("save_learner", {
    p_id: id, p_user: user || null, p_name: name, p_level: text(form, "level"),
    p_guardian_name: text(form, "guardianName"), p_guardian_phone: phone,
    p_sessions: sessions, p_price: price, p_bill_at: billAt,
    p_active: id === null || form.get("active") === "on", p_show_tryout: form.get("showTryout") === "on",
  });
  if (error) return failure("save_learner", error);
  refresh();
  if (id === null) redirect(`/admin/murid/${data}`);
  return { saved: "Data murid tersimpan." };
}

export async function linkAccount(learner: string, user: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(learner) || !isId(user)) return { error: messages["Account unavailable"] };
  const { error } = await service().rpc("link_learner_account", { p_learner: learner, p_user: user });
  if (error) return failure("link_learner_account", error);
  refresh();
  return { saved: "Akun tryout terhubung." };
}

export async function approveRecap(learner: string, version: string, _: FormState): Promise<FormState> {
  const admin = await requireAdmin();
  if (!isId(learner)) return { error: messages["Learner unavailable"] };
  const { error } = await service().rpc("approve_recap", { p_learner: learner, p_version: String(version), p_admin: admin.id });
  if (error) return failure("approve_recap", error);
  refresh();
  return { saved: "Rekap disetujui. Orang tua melihat versi ini." };
}

/** The part that a new lesson and a changed one have in common. */
function lessonDetails(form: FormData) {
  const tutor = form.get("tutor");
  const learners = form.getAll("learner");
  if (!isId(tutor)) return { error: "Pilih tutor." };
  if (!learners.length || !learners.every(isId)) return { error: messages["Invalid learners"] };
  const subject = text(form, "subject");
  if (!subject) return { error: "Isi mata pelajaran." };
  const starts = parseWib(form.get("starts"));
  const minutes = wholeNumber(form, "minutes", 15, 480);
  if (!starts || minutes === null) return { error: messages["Invalid lesson time"] };

  const online = form.get("mode") === "online";
  const place = text(form, "place");
  let url: string | null = null;
  if (online) {
    try { url = new URL(place).href; } catch { /* reported below */ }
    if (!url?.startsWith("https://")) return { error: "Tempel tautan Zoom atau Google Meet yang diawali https://." };
  }

  return { values: {
    p_tutor: tutor, p_learners: learners, p_subject: subject, p_mode: online ? "online" : "offline",
    p_place: online ? "" : place, p_url: url, p_starts: starts.toISOString(), p_minutes: minutes,
  } };
}

export async function scheduleLessons(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const { error: invalid, values } = lessonDetails(form);
  if (invalid) return { error: invalid };
  const weeks = wholeNumber(form, "weeks", 1, 26);
  if (weeks === null) return { error: messages["Invalid lesson time"] };
  const { data, error } = await service().rpc("schedule_lessons", { ...values, p_weeks: weeks });
  if (error) return failure("schedule_lessons", error);
  refresh();
  redirect(`/admin/les/kelas/${data}`);
}

export async function updateLesson(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Lesson closed"] };
  const { error: invalid, values } = lessonDetails(form);
  if (invalid) return { error: invalid };
  const { data, error } = await service().rpc("update_lesson", { p_lesson: id, ...values, p_following: form.get("scope") === "following" });
  if (error) return failure("update_lesson", error);
  refresh();
  return { saved: data === 1 ? "Kelas diperbarui." : `${data} sesi diperbarui.` };
}

export async function cancelLesson(id: string, following: boolean, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Lesson closed"] };
  const { data, error } = await service().rpc("cancel_lesson", { p_lesson: id, p_following: following === true });
  if (error) return failure("cancel_lesson", error);
  refresh();
  return { saved: `${data} sesi dibatalkan. Kuota murid tidak berkurang.` };
}

export async function reportLesson(id: string, done: boolean, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const topic = text(form, "topic");
  const rows = reportRows(form);
  if (!isId(id) || !topic || !rows || (!done && !rows.every(({ attendance }) => attendance in ATTENDANCE))) {
    return { error: messages["Invalid report"] };
  }
  const { error } = done
    ? await service().rpc("edit_lesson_report", { p_lesson: id, p_topic: topic, p_rows: rows })
    : await service().rpc("report_lesson", { p_lesson: id, p_topic: topic, p_rows: rows, p_via: "admin" });
  if (error) return failure("report_lesson", error);
  refresh();
  return { saved: "Laporan tersimpan." };
}

export async function reopenLesson(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Lesson closed"] };
  const { error } = await service().rpc("reopen_lesson", { p_lesson: id });
  if (error) return failure("reopen_lesson", error);
  refresh();
  return { saved: "Kehadiran dibuka lagi dan kuota dikembalikan." };
}

/** The account behind it is created on first use, so this also works for a learner who never signed in. */
export async function createTryoutLink(learner: string): Promise<LinkState> {
  await requireAdmin();
  if (!isId(learner)) return { error: messages["Learner unavailable"] };
  try {
    const link = await createStudentLink(learner);
    refresh();
    return link;
  } catch (error) {
    return failure("create_student_link", error as { message: string });
  }
}

export async function revokeTryoutLinks(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Learner unavailable"] };
  const { error } = await service().rpc("revoke_student_links", { p_learner: id });
  if (error) return failure("revoke_student_links", error);
  refresh();
  return { saved: "Semua tautan tryout murid ini dimatikan." };
}

async function shareLink(target: Parameters<typeof createShareLink>[0]): Promise<LinkState> {
  await requireAdmin();
  if (!Object.values(target).every(isId)) return { error: messages["Link target unavailable"] };
  try {
    const link = await createShareLink(target);
    refresh();
    return link;
  } catch (error) {
    return failure("create_share_link", error as { message: string });
  }
}

export async function createTutorLink(tutor: string) { return shareLink({ tutor }); }
export async function createRecapLink(learner: string) { return shareLink({ learner }); }

export async function revokeTutorLinks(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Tutor unavailable"] };
  const { error } = await service().rpc("revoke_tutor_links", { p_tutor: id });
  if (error) return failure("revoke_tutor_links", error);
  refresh();
  return { saved: "Semua tautan tutor ini dimatikan." };
}

export async function revokeRecapLink(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Learner unavailable"] };
  const { error } = await service().rpc("revoke_learner_link", { p_learner: id });
  if (error) return failure("revoke_learner_link", error);
  refresh();
  return { saved: "Tautan rekap dimatikan." };
}

export async function payInvoice(id: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const on = form.get("on");
  if (!isId(id) || !isDay(on)) return { error: messages["Invalid date"] };
  const { error } = await service().rpc("pay_invoice", { p_invoice: id, p_on: on, p_admin: admin.id });
  if (error) return failure("pay_invoice", error);
  refresh();
  return { saved: "Pembayaran tercatat di kas." };
}

/** Runs when the WhatsApp message is opened; whether it was then sent is up to the admin. */
export async function markInvoiceSent(id: string) {
  await requireAdmin();
  if (!isId(id)) return;
  const { error } = await service().from("invoices").update({ sent_at: new Date().toISOString() }).eq("id", id);
  if (error) console.error("invoice_sent", error.code);
  else refresh();
}

export async function voidInvoice(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  if (!isId(id)) return { error: messages["Invoice closed"] };
  const { error } = await service().rpc("void_invoice", { p_invoice: id });
  if (error) return failure("void_invoice", error);
  refresh();
  return { saved: "Tagihan dibatalkan." };
}

export async function savePaymentInfo(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const info = text(form, "info");
  if (info.length > 500) return { error: "Informasi pembayaran maksimal 500 karakter." };
  const { error } = await service().from("center_settings").update({ payment_info: info }).eq("id", true);
  if (error) return failure("center_settings", error);
  refresh();
  return { saved: "Informasi pembayaran tersimpan." };
}

export async function addCashEntry(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const direction = form.get("direction");
  const amount = rupiahAmount(form.get("amount"));
  const category = text(form, "category");
  const on = form.get("on");
  if (direction !== "in" && direction !== "out") return { error: "Pilih uang masuk atau keluar." };
  if (!amount) return { error: "Isi jumlah dalam rupiah, misalnya 150.000." };
  if (!category || category.length > 60) return { error: "Isi kategori, maksimal 60 karakter." };
  if (!isDay(on)) return { error: messages["Invalid date"] };
  const { error } = await service().from("cash_entries")
    .insert({ direction, amount, category, note: text(form, "note").slice(0, 300), happened_on: on, created_by: admin.id });
  if (error) return failure("cash_entries", error);
  refresh();
  return { saved: "Catatan kas tersimpan." };
}

export async function voidCashEntry(id: string, _: FormState): Promise<FormState> {
  const admin = await requireAdmin();
  if (!isId(id)) return { error: messages["Entry closed"] };
  const { error } = await service().rpc("void_cash_entry", { p_entry: id, p_admin: admin.id });
  if (error) return failure("void_cash_entry", error);
  refresh();
  return { saved: "Catatan dibatalkan." };
}

export async function payTutor(tutor: string, month: string, expected: number, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const on = form.get("on");
  if (!isId(tutor) || !isMonth(month) || !Number.isInteger(expected) || !isDay(on)) return { error: messages["Invalid date"] };
  const { error } = await service().rpc("pay_tutor", {
    p_tutor: tutor, p_month: `${month}-01`, p_expected: expected, p_on: on, p_admin: admin.id,
  });
  if (error) return failure("pay_tutor", error);
  refresh();
  return { saved: "Honor dibayar dan tercatat di kas." };
}
