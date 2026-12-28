import Link from "next/link";
import { ATTENDANCE, dayLabel, type Attendance } from "@/lib/les";
import { PHASE_LABELS, type CyclePhase } from "@/lib/results";
import styles from "@/app/admin/les/les.module.css";

export type RecapContent = {
  reports: {
    lesson: string; subject: string; tutor: string; starts_at: string; attendance: Attendance;
    topic: string; good: string; practice: string; homework: string;
  }[];
  tryouts: {
    attempt: string; title: string; subject: string; phase: CyclePhase | null; finished_at: string;
    score: number; answered: boolean; topics: { topic: string; review: number; total: number }[];
  }[];
};

/**
 * The parent page and the admin preview render the same thing. With `approved`, the admin also sees
 * which parts parents have not read yet and where to correct a report.
 */
export function RecapBody({ content, approved }: { content: RecapContent; approved?: RecapContent | null }) {
  const review = approved !== undefined;
  const seen = new Set([...approved?.reports ?? [], ...approved?.tryouts ?? []].map((item) => JSON.stringify(item)));
  const mark = (item: object) => review && !seen.has(JSON.stringify(item)) && <span className={styles.fresh}>Belum disetujui</span>;
  return <>
    {content.tryouts.length > 0 && <section className="stack">
      <h2>Hasil tryout</h2>
      {content.tryouts.map((tryout) => <article className={styles.report} key={tryout.attempt}>
        <div className={styles.reportHead}>
          <strong>{tryout.title}</strong>{mark(tryout)}
          <strong className={styles.score}>{tryout.score} / 100</strong>
        </div>
        <p className="muted">{[tryout.subject, tryout.phase && PHASE_LABELS[tryout.phase], dayLabel(tryout.finished_at)].filter(Boolean).join(" · ")}</p>
        {tryout.topics.length > 0
          ? <dl><div><dt>Utamakan dipelajari lagi</dt><dd>{tryout.topics.map(({ topic }) => topic).join(", ")}</dd></div></dl>
          : <p>{tryout.answered ? "Semua soal dijawab benar." : "Belum ada soal yang terjawab lengkap."}</p>}
      </article>)}
    </section>}
    <section className="stack">
      <h2>Laporan belajar</h2>
      {content.reports.length ? content.reports.map((report) => <article className={styles.report} key={report.lesson}>
        <div className={styles.reportHead}><strong>{report.subject}: {report.topic}</strong>{mark(report)}</div>
        <p className="muted">{dayLabel(report.starts_at)} · {report.tutor} · {ATTENDANCE[report.attendance]}</p>
        <dl>
          {report.good && <div><dt>Yang sudah bagus</dt><dd>{report.good}</dd></div>}
          {report.practice && <div><dt>Yang perlu dilatih</dt><dd>{report.practice}</dd></div>}
          {report.homework && <div><dt>Latihan di rumah</dt><dd>{report.homework}</dd></div>}
        </dl>
        {review && <Link href={`/admin/les/kelas/${report.lesson}`}>Ubah laporan</Link>}
      </article>) : <p className="muted">Belum ada laporan belajar.</p>}
    </section>
  </>;
}
