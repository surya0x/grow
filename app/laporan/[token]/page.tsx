import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { DeadLink, PublicFrame } from "@/components/public-frame";
import { dayLabel, timeRange } from "@/lib/les";
import styles from "../../admin/les/les.module.css";
import { readTutorLink } from "./tutor-link";

export const metadata: Metadata = { title: "Jadwal dan laporan tutor", robots: { index: false, follow: false } };

export default async function HalamanTutor({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const tutor = await readTutorLink(token);
  if (!tutor) return <DeadLink />;
  return <PublicFrame title={`Halo, ${tutor.name}`} detail="Jadwal mengajar dan laporan les Anda di Grow. Simpan tautan ini untuk sesi berikutnya.">
    <section className="stack">
      <h2>Perlu laporan</h2>
      {tutor.waiting.length ? <ul className={styles.rows}>{tutor.waiting.map((lesson) => <li className={styles.row} key={lesson.id}>
        <div>
          <strong>{lesson.subject}</strong>
          <p className="muted">{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB</p>
          <p className="muted">{lesson.learners.map(({ name }) => name).join(", ")}</p>
        </div>
        <Link className="button" href={`/laporan/${token}/${lesson.id}`}>Isi laporan</Link>
      </li>)}</ul> : <p className="notice">Semua laporan sudah masuk. Terima kasih!</p>}
    </section>
    <section className="stack">
      <h2>Dua minggu ke depan</h2>
      {tutor.upcoming.length ? <ul className={styles.rows}>{tutor.upcoming.map((lesson) => <li className={styles.row} key={lesson.id}>
        <div>
          <strong>{lesson.subject} · {lesson.learners.join(", ")}</strong>
          <p className="muted">{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB</p>
          {lesson.place && <p className="muted">{lesson.place}</p>}
        </div>
        {lesson.meeting_url && <a className="button secondary" href={lesson.meeting_url} target="_blank" rel="noreferrer">Buka kelas</a>}
      </li>)}</ul> : <p className="muted">Belum ada kelas terjadwal.</p>}
    </section>
    {tutor.sent.length > 0 && <section className="stack">
      <h2>Laporan terkirim</h2>
      <ul className={styles.rows}>{tutor.sent.map((lesson) => <li className={styles.row} key={lesson.id}>
        <div><strong>{lesson.subject}: {lesson.topic}</strong><p className="muted">{dayLabel(lesson.starts_at)}</p></div>
      </li>)}</ul>
    </section>}
    <p className="muted">Halaman ini khusus untuk Anda. Mohon tidak meneruskan tautannya.</p>
  </PublicFrame>;
}
