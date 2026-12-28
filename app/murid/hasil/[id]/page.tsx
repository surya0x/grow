import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeResult, requireStudent } from "@/lib/auth";
import {
  COMPARISON_REQUIREMENT, comparisonChange, comparisonScore, countStatuses, dateLabel, noWeakTopics, PHASE_LABELS,
  summarize, topicHeading, topicReviewLabel,
} from "@/lib/results";
import { loadResult } from "@/lib/result-store";
import styles from "./results.module.css";
import { ArrowLeft, BookOpen, CircleCheckBig, Download } from "lucide-react";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStudent();
  const { id } = await params;
  const result = await loadResult(user.id, id);
  if (!result) notFound();
  const { attempt } = result;
  if (!canSeeResult(user, attempt.id)) return (
    <main className={`shell stack ${styles.result}`}>
      <section className={`card stack ${styles.report}`} aria-labelledby="judul-hasil">
        <p className="eyebrow">{attempt.subject}{attempt.phase && ` · ${PHASE_LABELS[attempt.phase]}`}</p>
        <h1 id="judul-hasil"><CircleCheckBig size={28} style={{ verticalAlign: "-4px" }} /> Tryout sudah dikumpulkan</h1>
        <p>{attempt.title}, selesai {dateLabel(attempt.finished_at)}.</p>
        <p className="muted">Grow memeriksa hasilnya dulu. Nilai dan topik yang perlu diulang muncul di sini setelah disetujui.</p>
        <Link className="button" style={{ justifySelf: "start" }} href="/murid"><ArrowLeft size={17}/>Kembali ke dasbor</Link>
      </section>
    </main>
  );
  const comparison = result.other && !canSeeResult(user, result.other) ? null : result.comparison;

  const summary = summarize(attempt.result);
  const counts = countStatuses(attempt.result);
  const statusLabel = { correct: "Benar", wrong: "Salah", empty: "Kosong" } as const;

  return (
    <main className={`shell stack ${styles.result}`}>
      <Link className={styles.back} href="/murid"><ArrowLeft size={17}/>Kembali ke dasbor</Link>

      <section className={`card stack ${styles.report}`} aria-labelledby="judul-hasil">
        <div className={styles.split}>
          <div>
            <p className="eyebrow">{attempt.subject}{attempt.phase && ` · ${PHASE_LABELS[attempt.phase]}`}</p>
            <h1 id="judul-hasil">{attempt.title}</h1>
            <p className="muted">Selesai: {dateLabel(attempt.finished_at)}</p>
          </div>
          <a className="button" href={`/murid/hasil/${attempt.id}/pdf`}><Download size={17}/>Unduh PDF</a>
        </div>
        <div className={styles.scoreGrid}>
          <div>
            <p className={styles.score}>{summary.score} <small>/ 100</small></p>
            <p className="muted">Nilai latihan ({counts.correct} dari {counts.total} soal benar), bukan skor resmi TKA.</p>
          </div>
          <dl className={styles.tally}>
            <div><dd className={styles.correct}>{counts.correct}</dd><dt>Benar</dt></div>
            <div><dd className={styles.wrong}>{counts.wrong}</dd><dt>Salah</dt></div>
            <div><dd className={styles.empty}>{counts.empty}</dd><dt>Kosong</dt></div>
          </dl>
        </div>
        {attempt.result.length > 0 && (
          <div className="stack" style={{ gap: 10 }}>
            <ul className={styles.qMap} aria-label="Peta status jawaban per nomor soal">
              {attempt.result.map((item, idx) => (
                <li
                  key={idx}
                  className={styles.qDot}
                  data-status={item.status}
                  aria-label={`Soal ${idx + 1}, ${statusLabel[item.status]}`}
                  title={`Soal ${idx + 1} · ${item.topic} · ${statusLabel[item.status]}`}
                >
                  {idx + 1}
                </li>
              ))}
            </ul>
            <p className={styles.qLegend}>
              <span><i data-status="correct" />Benar</span>
              <span><i data-status="wrong" />Salah</span>
              <span><i data-status="empty" />Kosong / belum lengkap</span>
            </p>
          </div>
        )}
      </section>

      {comparison && (
        <section className="card stack" aria-labelledby="judul-perbandingan">
          <h2 id="judul-perbandingan">Perbandingan Awal dan Akhir · {attempt.subject}</h2>
          <p>Awal: <strong>{comparisonScore(comparison.awal)}</strong> · Akhir: <strong>{comparisonScore(comparison.akhir)}</strong></p>
          <p>Perubahan skor latihan: <strong>{comparisonChange(comparison.change)}</strong></p>
          {comparison.change === null && <p className="muted">{COMPARISON_REQUIREMENT}</p>}
        </section>
      )}

      <section className="card stack motion-enter" aria-labelledby="judul-topik">
        <h2 id="judul-topik"><BookOpen size={20}/>{topicHeading(summary)}</h2>
        {summary.weakTopics.length === 0 ? <p>{noWeakTopics(summary.hasAnswered)}</p> : (
          <ul className={styles.topics}>
            {summary.weakTopics.map((topic) => (
              <li key={topic.name}><strong>{topic.name}</strong>: {topicReviewLabel(topic)}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
