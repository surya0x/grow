import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ChevronRight, UserPlus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, dayLabel, dayStart, isoDay, rupiah, shortDay, tutorLinkText } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../admin-tools.module.css";
import { createTutorLink } from "./actions";
import { lessonFields, pendingRecaps, type LessonRow } from "./data";
import { ShareLink } from "./forms";
import { LessonLink, Reminders } from "./lesson-row";
import styles from "./les.module.css";

export const metadata: Metadata = { title: "Les hari ini" };

const RECAPS_SHOWN = 5;

/** Compares every active student's draft with what parents can read, so it loads after the rest of the page. */
async function PendingRecaps() {
  const pending = await pendingRecaps();
  return <section className="card stack">
    <div className={tools.headingRow}><h2>Rekap menunggu persetujuan</h2>{pending.length > 0 && <strong>{pending.length}</strong>}</div>
    {pending.length ? <>
      <ul className={styles.rows}>{pending.slice(0, RECAPS_SHOWN).map(({ id, name, approved_at }) => <li key={id}>
        <Link className={styles.row} href={`/admin/murid/${id}/rekap`}>
          <div><strong>{name}</strong><p className="muted">{approved_at ? `Terakhir disetujui ${shortDay(approved_at)}` : "Belum pernah disetujui"}</p></div>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </li>)}</ul>
      {pending.length > RECAPS_SHOWN && <p className="muted">Dan {pending.length - RECAPS_SHOWN} lainnya. Setelah satu selesai, Anda bisa langsung lanjut ke berikutnya.</p>}
    </> : <p className="muted">Semua rekap sudah disetujui.</p>}
  </section>;
}

export default async function LesHariIni() {
  await requireAdmin();
  const db = service();
  const now = new Date();
  const today = isoDay(now);
  const tomorrow = addDays(today, 1);
  const [soon, waiting, learners, unpaid, tutors] = await Promise.all([
    db.from("lessons").select(lessonFields).neq("status", "cancelled")
      .gte("starts_at", dayStart(today).toISOString()).lt("starts_at", dayStart(addDays(today, 2)).toISOString())
      .order("starts_at").returns<LessonRow[]>(),
    db.from("lessons").select(lessonFields, { count: "exact" }).eq("status", "scheduled")
      .lt("ends_at", now.toISOString()).order("starts_at").limit(50).returns<LessonRow[]>(),
    db.from("learners").select("id", { count: "exact", head: true }).eq("active", true),
    db.from("invoices").select("amount,due_on").is("paid_on", null).is("voided_at", null).returns<{ amount: number; due_on: string }[]>(),
    db.from("tutors").select("id", { count: "exact", head: true }).eq("active", true),
  ]);
  for (const { error } of [soon, waiting, learners, unpaid, tutors]) if (error) throw error;
  const lessons = soon.data!.filter(({ starts_at }) => isoDay(starts_at) === today);
  const next = soon.data!.filter(({ starts_at, status }) => isoDay(starts_at) === tomorrow && status === "scheduled");
  const byTutor = Map.groupBy(waiting.data!, ({ tutor }) => tutor.id);
  const owed = unpaid.data!.reduce((sum, { amount }) => sum + amount, 0);
  const late = unpaid.data!.filter(({ due_on }) => due_on < today).length;
  const steps = [
    { done: Boolean(tutors.count), href: "/admin/les/tutor/baru", label: "Tambahkan tutor dan honor per sesi" },
    { done: Boolean(learners.count), href: "/admin/murid/baru", label: "Tambahkan murid dan paket pertemuannya" },
  ].filter(({ done }) => !done);

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Les hari ini</h1><p className="muted">{dayLabel(now)}</p></div>
      <Link href="/admin/les/kelas/baru" className="button"><CalendarPlus size={16} />Jadwalkan kelas</Link>
    </header>
    <nav className={styles.kpis} aria-label="Ringkasan les">
      <Link href="/admin/les/kelas"><span>Kelas hari ini</span><strong>{lessons.length}</strong><small>{lessons.filter(({ status }) => status === "done").length} sudah dilaporkan</small></Link>
      <Link href="/admin/murid?jenis=les"><span>Murid aktif</span><strong>{learners.count}</strong><small>{tutors.count} tutor aktif</small></Link>
      <a href="#laporan"><span>Menunggu laporan</span><strong>{waiting.count}</strong><small>Sesi selesai tanpa laporan</small></a>
      <Link href="/admin/les/tagihan"><span>Belum dibayar</span><strong>{rupiah(owed)}</strong><small>{unpaid.data!.length} tagihan, {late} lewat jatuh tempo</small></Link>
    </nav>
    {steps.length > 0 && <section className="card stack">
      <h2>Siapkan operasional les</h2>
      <ul className={styles.rows}>{steps.map(({ href, label }) => <li key={href}>
        <Link className={styles.row} href={href}><strong>{label}</strong><UserPlus size={17} aria-hidden="true" /></Link>
      </li>)}</ul>
    </section>}
    <div className={styles.split}>
      <div className="stack">
        <section className="card stack" id="laporan">
          <h2>Menunggu laporan</h2>
          {byTutor.size ? <>
            <p className="muted">{tutors.count === 1 ? "Ketuk kelasnya untuk mengisi laporan. Kuota dan tagihan dihitung setelah itu." : "Kuota murid, tagihan, dan honor baru dihitung setelah laporan masuk."}</p>
            {[...byTutor.values()].map((own) => <div className={styles.group} key={own[0].tutor.id}>
              <div className={tools.headingRow}>
                <h3>{own[0].tutor.name} · {own.length} sesi</h3>
                {tutors.count !== 1 && <ShareLink action={createTutorLink.bind(null, own[0].tutor.id)} label="Minta laporan" copy={false} phone={own[0].tutor.phone}
                  message={tutorLinkText(own[0].tutor.name, own.length, "{url}")} />}
              </div>
              <ul className={styles.rows}>{own.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} showDay /></li>)}</ul>
            </div>)}
            {waiting.count! > waiting.data!.length && <p className="muted">Menampilkan {waiting.data!.length} sesi terlama dari {waiting.count}.</p>}
          </> : <p className="muted">Semua sesi yang selesai sudah punya laporan.</p>}
        </section>
        <section className="card stack">
          <h2>Jadwal hari ini</h2>
          {lessons.length
            ? <ul className={styles.rows}>{lessons.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} /></li>)}</ul>
            : <div className="empty-log"><CalendarDays size={28} /><strong>Tidak ada kelas hari ini</strong><Link href="/admin/les/kelas">Lihat jadwal minggu ini</Link></div>}
        </section>
      </div>
      <div className="stack">
        <Suspense fallback={<div className="skeleton-card" style={{ minHeight: 180 }} aria-hidden="true" />}><PendingRecaps /></Suspense>
        <section className="card stack">
          <h2>Kelas besok</h2>
          {next.length ? <ul className={styles.rows}>{next.map((lesson) => <li key={lesson.id} className="stack" style={{ gap: 8 }}>
            <LessonLink lesson={lesson} />
            <Reminders lesson={lesson} />
          </li>)}</ul> : <p className="muted">Belum ada kelas besok.</p>}
        </section>
      </div>
    </div>
  </main>;
}
