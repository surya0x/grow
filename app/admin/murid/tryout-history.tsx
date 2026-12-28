import "server-only";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, History } from "lucide-react";
import {
  COMPARISON_REQUIREMENT, compareCycle, comparisonChange, comparisonScore, dateLabel, monthLabel,
  PHASE_LABELS, score, type CyclePhase, type ResultItem,
} from "@/lib/results";
import { service } from "@/lib/supabase";
import styles from "./directory.module.css";
import { PAGE_SIZE, Pagination } from "./pagination";

type Cycle = { id: string; name: string; report_month: string };
type Attempt = {
  id: string; title: string; subject: string; finished_at: string;
  phase: CyclePhase | null; correct_count: number; question_count: number; cycle: Cycle | null;
};
type Outcome = { cycle_id: string; phase: CyclePhase; result: ResultItem[] };

export async function TryoutHistory({ userId, page, path }: { userId: string; page: number; path: string }) {
  const db = service();
  const from = (page - 1) * PAGE_SIZE;
  const history = await db.from("attempts")
    .select("id, title, subject, phase, finished_at, correct_count, question_count, cycle:cycles(id, name, report_month)", { count: "exact" })
    .eq("user_id", userId)
    .not("finished_at", "is", null)
    .order("finished_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
    .returns<Attempt[]>();
  if (history.error?.code === "PGRST103") notFound();
  if (history.error) throw history.error;
  if (!history.data.length) return <section className="card empty-log">
    <History size={28}/><strong>Belum ada tryout selesai</strong>
    <p>Riwayat dan perkembangan skor akan muncul setelah murid menyelesaikan tryout.</p>
  </section>;

  const cycles = new Map<string, Cycle & { subject: string; awal?: ResultItem[]; akhir?: ResultItem[] }>();
  for (const { cycle, subject } of history.data) {
    if (cycle && !cycles.has(cycle.id)) cycles.set(cycle.id, { ...cycle, subject });
  }
  if (cycles.size) {
    // Fetch both phases even when the other attempt is on another history page.
    const outcomes = await db.from("attempt_outcomes")
      .select("cycle_id, phase, result")
      .eq("user_id", userId)
      .not("finished_at", "is", null)
      .in("cycle_id", [...cycles.keys()])
      .returns<Outcome[]>();
    if (outcomes.error) throw outcomes.error;
    for (const { cycle_id, phase, result } of outcomes.data) cycles.get(cycle_id)![phase] = result;
  }

  return <>
    {cycles.size > 0 && <section className="card stack" aria-labelledby="perkembangan">
      <h2 id="perkembangan">Perkembangan tryout</h2>
      <ul className={styles.rows}>
        {[...cycles.values()].map((cycle) => {
          const comparison = compareCycle(cycle.awal, cycle.akhir);
          return <li className={styles.growth} key={cycle.id}>
            <div><strong>{cycle.name}</strong><p className="muted">{cycle.subject} · {monthLabel(cycle.report_month)}</p></div>
            <dl>
              <div><dt>Awal</dt><dd>{comparisonScore(comparison.awal)}</dd></div>
              <div><dt>Akhir</dt><dd>{comparisonScore(comparison.akhir)}</dd></div>
              <div><dt>Perubahan</dt><dd>{comparisonChange(comparison.change)}</dd></div>
            </dl>
          </li>;
        })}
      </ul>
      <p className="muted">{(history.count ?? 0) > PAGE_SIZE && "Siklus mengikuti halaman riwayat yang dipilih. "}{COMPARISON_REQUIREMENT}</p>
    </section>}
    <section className="card stack" aria-labelledby="riwayat">
      <h2 id="riwayat">Riwayat tryout selesai ({history.count})</h2>
      <ul className={styles.rows}>
        {history.data.map((attempt) => {
          const month = attempt.cycle?.report_month.slice(0, 7);
          const href = `/admin/hasil?${month ? `bulan=${month}&` : ""}mapel=${encodeURIComponent(attempt.subject)}&hasil=${attempt.id}`;
          return <li key={attempt.id}>
            <Link className={`${styles.attempt} ${styles.attemptLink}`} href={href}>
              <div>
                <strong>{attempt.title}</strong>
                <p className="muted">{attempt.subject}{attempt.phase && ` · ${PHASE_LABELS[attempt.phase]}`}{attempt.cycle && ` · ${attempt.cycle.name}`}</p>
                <time dateTime={attempt.finished_at}>{dateLabel(attempt.finished_at)}</time>
              </div>
              <span className={styles.scoreGo}>
                <strong>{score({ correct: attempt.correct_count, total: attempt.question_count })} / 100</strong>
                <ChevronRight size={16} aria-label="Lihat rincian per topik"/>
              </span>
            </Link>
          </li>;
        })}
      </ul>
      <Pagination page={page} total={history.count ?? 0} label="Halaman riwayat tryout" href={(next) => `${path}?riwayat=${next}`}/>
    </section>
  </>;
}
