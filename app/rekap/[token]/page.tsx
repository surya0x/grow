import type { Metadata } from "next";
import { connection } from "next/server";
import { DeadLink, PublicFrame } from "@/components/public-frame";
import { RecapBody, type RecapContent } from "@/components/recap-body";
import { dayLabel, shortDay, timeRange } from "@/lib/les";
import { tokenHash } from "@/lib/share-link";
import { service } from "@/lib/supabase";
import styles from "../../admin/les/les.module.css";

export const metadata: Metadata = { title: "Rekap belajar", robots: { index: false, follow: false } };

type Recap = RecapContent & {
  name: string; level: string; sessions: number | null; used: number; approved_at: string | null;
  upcoming: { subject: string; tutor: string; starts_at: string; ends_at: string; mode: string; place: string; meeting_url: string | null }[];
};

export default async function Rekap({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const hash = tokenHash((await params).token);
  if (!hash) return <DeadLink />;
  const { data, error } = await service().rpc("read_parent_link", { p_hash: hash });
  if (error) throw new Error("Tautan tidak dapat dibuka.");
  const recap = data as Recap | null;
  if (!recap) return <DeadLink />;

  return <PublicFrame title={`Rekap belajar ${recap.name}`} detail={[recap.level, "Grow Learning Center"].filter(Boolean).join(" · ")}>
    {recap.sessions !== null && <section className="stack" style={{ gap: 8 }}>
      <p><strong>{recap.used} dari {recap.sessions}</strong> pertemuan paket ini sudah terpakai.</p>
      <div className={styles.quota} role="progressbar" aria-label="Pertemuan terpakai" aria-valuemin={0} aria-valuemax={recap.sessions} aria-valuenow={recap.used}>
        <span style={{ width: `${100 * recap.used / recap.sessions}%` }} />
      </div>
    </section>}
    <section className="stack">
      <h2>Jadwal berikutnya</h2>
      {recap.upcoming.length ? <ul className={styles.rows}>{recap.upcoming.map((lesson) => <li className={styles.row} key={lesson.starts_at}>
        <div>
          <strong>{lesson.subject} · {lesson.tutor}</strong>
          <p className="muted">{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB</p>
          {lesson.place && <p className="muted">{lesson.place}</p>}
        </div>
        {lesson.meeting_url && <a className="button secondary" href={lesson.meeting_url} target="_blank" rel="noreferrer">Buka kelas</a>}
      </li>)}</ul> : <p className="muted">Belum ada jadwal berikutnya.</p>}
    </section>
    <RecapBody content={recap} />
    <p className="muted">{recap.approved_at && `Laporan diperiksa Grow pada ${shortDay(recap.approved_at)}. `}Halaman ini khusus untuk keluarga {recap.name}. Mohon tidak meneruskan tautannya.</p>
  </PublicFrame>;
}
