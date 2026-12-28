"use server";

import { ATTENDANCE } from "@/lib/les";
import { tokenHash } from "@/lib/share-link";
import { service } from "@/lib/supabase";
import { isCycleId as isId } from "../../admin/jadwal/dates";
import { reportRows } from "../../admin/les/report-rows";

export type ReportState = { error?: string; sent?: boolean };

const messages: Record<string, string> = {
  "Link unavailable": "Tautan Anda sudah tidak berlaku, atau sesi ini dipindah ke tutor lain. Hubungi pengelola Grow.",
  "Lesson closed": "Laporan sesi ini sudah diisi.",
  "Lesson not started": "Laporan baru bisa dikirim setelah kelas dimulai.",
  "Invalid report": "Isi materi dan kehadiran setiap murid.",
};

/** The token is the only credential here; the database checks inside the transaction that the lesson is this tutor's. */
export async function sendReport(token: string, lesson: string, _: ReportState, form: FormData): Promise<ReportState> {
  const hash = typeof token === "string" ? tokenHash(token) : null;
  if (!hash || !isId(lesson)) return { error: messages["Link unavailable"] };
  const topic = form.get("topic");
  const rows = reportRows(form);
  if (typeof topic !== "string" || !topic.trim() || !rows?.every(({ attendance }) => Object.hasOwn(ATTENDANCE, attendance))) {
    return { error: messages["Invalid report"] };
  }
  const { error } = await service().rpc("report_with_link", { p_hash: hash, p_lesson: lesson, p_topic: topic, p_rows: rows });
  if (!error) return { sent: true };
  if (Object.hasOwn(messages, error.message)) return { error: messages[error.message] };
  console.error("report_with_link", error.code || error.message);
  return { error: "Laporan belum terkirim. Coba lagi." };
}
