import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ClipboardCheck, UserPlus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, dayLabel, dayStart, isoDay, rupiah } from "@/lib/les";
import { service } from "@/lib/supabase";
import { lessonFields, type LessonRow } from "./data";
import { LessonLink } from "./lesson-row";
import styles from "./les.module.css";

export const metadata: Metadata = { title: "Les hari ini" };

export default async function LesHariIni() {
  await requireAdmin();
  const db = service();
  const now = new Date();
  const today = isoDay(now);
  const [lessons, waiting, learners, unpaid, tutors] = await Promise.all([
    db.from("lessons").select(lessonFields).neq("status", "cancelled")
      .gte("starts_at", dayStart(today).toISOString()).lt("starts_at", dayStart(addDays(today, 1)).toISOString())
      .order("starts_at").returns<LessonRow[]>(),
    db.from("lessons").select(lessonFields, { count: "exact" }).eq("status", "scheduled")
      .lt("ends_at", now.toISOString()).order("starts_at").limit(20).returns<LessonRow[]>(),
    db.from("learners").select("id", { count: "exact", head: true }).eq("active", true),
    db.from("invoices").select("amount,due_on").is("paid_on", null).is("voided_at", null).returns<{ amount: number; due_on: string }[]>(),
    db.from("tutors").select("id", { count: "exact", head: true }).eq("active", true),
  ]);
  for (const { error } of [lessons, waiting, learners, unpaid, tutors]) if (error) throw error;
  const owed = unpaid.data!.reduce((sum, { amount }) => sum + amount, 0);
  const late = unpaid.data!.filter(({ due_on }) => due_on < today).length;
  const steps = [
    { done: Boolean(tutors.count), href: "/admin/les/tutor#baru", label: "Tambahkan tutor dan honor per sesi" },
    { done: Boolean(learners.count), href: "/admin/les/murid#baru", label: "Tambahkan murid dan paket pertemuannya" },
  ];

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Les hari ini</h1><p className="muted">{dayLabel(now)}</p></div>
      <Link href="/admin/les/kelas#baru" className="button"><CalendarPlus size={16} />Jadwalkan kelas</Link>
    </header>
    <dl className={styles.kpis}>
      <div><dt>Kelas hari ini</dt><dd>{lessons.data!.length}<small>{lessons.data!.filter(({ status }) => status === "done").length} sudah dilaporkan</small></dd></div>
      <div><dt>Murid aktif</dt><dd>{learners.count}<small>{tutors.count} tutor aktif</small></dd></div>
      <div><dt>Menunggu laporan</dt><dd>{waiting.count}<small>Sesi selesai tanpa laporan</small></dd></div>
      <div><dt>Belum dibayar</dt><dd>{rupiah(owed)}<small>{unpaid.data!.length} tagihan, {late} lewat jatuh tempo</small></dd></div>
    </dl>
    {steps.some(({ done }) => !done) && <section className="card stack">
      <h2>Siapkan operasional les</h2>
      <ul className={styles.rows}>{steps.filter(({ done }) => !done).map(({ href, label }) => <li key={href}>
        <Link className={styles.row} href={href}><strong>{label}</strong><UserPlus size={17} aria-hidden="true" /></Link>
      </li>)}</ul>
    </section>}
    {waiting.data!.length > 0 && <section className="card stack">
      <h2>Menunggu laporan</h2>
      <p className="muted">Kuota murid, tagihan, dan honor tutor baru dihitung setelah laporan masuk.</p>
      <ul className={styles.rows}>{waiting.data!.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} showDay /></li>)}</ul>
    </section>}
    <section className="card stack">
      <h2>Jadwal hari ini</h2>
      {lessons.data!.length
        ? <ul className={styles.rows}>{lessons.data!.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} /></li>)}</ul>
        : <div className="empty-log"><CalendarDays size={28} /><strong>Tidak ada kelas hari ini</strong><Link href="/admin/les/kelas">Lihat jadwal minggu ini</Link></div>}
    </section>
    {waiting.count === 0 && lessons.data!.length > 0 && <p className="notice"><ClipboardCheck size={16} /> Semua sesi yang selesai sudah punya laporan.</p>}
  </main>;
}
