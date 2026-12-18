import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, History, Search, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  COMPARISON_REQUIREMENT, compareCycle, comparisonChange, comparisonScore, dateLabel, monthLabel,
  PHASE_LABELS, score, type CyclePhase, type ResultItem,
} from "@/lib/results";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import tools from "../admin-tools.module.css";
import styles from "./directory.module.css";

const PAGE_SIZE = 20;
const path = "/admin/murid";

type Cycle = { id: string; name: string; report_month: string };
type Attempt = {
  id: string; title: string; subject: string; finished_at: string;
  phase: CyclePhase | null; correct_count: number; question_count: number; cycle: Cycle | null;
};
type Outcome = { cycle_id: string; phase: CyclePhase; result: ResultItem[] };

function pageNumber(value: string | string[] | undefined) {
  const page = Number(value ?? 1);
  if (Array.isArray(value) || !Number.isInteger(page) || page < 1 || page > 100_000_000) notFound();
  return page;
}

function Pagination({ page, total, query }: { page: number; total: number; query: { q: string; halaman?: number; murid?: string } }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const href = (next: number) => ({ pathname: path, query: { ...query, [query.murid ? "riwayat" : "halaman"]: next } });
  return <nav className={tools.headingRow} aria-label={query.murid ? "Halaman riwayat" : "Halaman data murid"}>
    {page > 1 && <Link className="button secondary" href={href(page - 1)}>Sebelumnya</Link>}
    <span className="muted">Halaman {page} dari {pages}</span>
    {page < pages && <Link className="button secondary" href={href(page + 1)}>Berikutnya</Link>}
  </nav>;
}

async function StudentHistory({ userId, page, list }: { userId: string; page: number; list: { q: string; halaman: number } }) {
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
      <h2 id="perkembangan">Perkembangan per siklus</h2>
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
      <Pagination page={page} total={history.count ?? 0} query={{ ...list, murid: userId }}/>
    </section>
  </>;
}

export default async function DataMurid({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const halaman = pageNumber(params.halaman);
  const students = await loadStudents();
  if (params.murid !== undefined) {
    const student = students.find(({ id }) => id === params.murid);
    if (!student) notFound();
    const list = { q, halaman };
    return <main className={`shell stack ${styles.directory}`}>
      <header className="overview-head">
        <div><h1>{student.name}</h1><p className="muted">{student.email}</p></div>
        <Link className="button secondary" href={{ pathname: path, query: list }}><ArrowLeft size={16}/>Kembali ke data murid</Link>
      </header>
      <StudentHistory userId={student.id} page={pageNumber(params.riwayat)} list={list}/>
    </main>;
  }

  const term = q.toLowerCase();
  const matches = term ? students.filter(({ name, email }) => name.toLowerCase().includes(term) || email.toLowerCase().includes(term)) : students;
  const from = (halaman - 1) * PAGE_SIZE;
  if (halaman > 1 && from >= matches.length) notFound();
  return <main className={`shell stack ${styles.directory}`}>
    <header className="overview-head">
      <h1>Data murid</h1>
      <span className="muted">{students.length} murid terverifikasi</span>
    </header>
    <section className="card stack" aria-label="Daftar murid">
      <form action={path} role="search" className={styles.search}>
        <input type="search" name="q" key={q} defaultValue={q} aria-label="Cari nama atau email murid" placeholder="Cari nama atau email murid"/>
        <button className="button"><Search size={16}/>Cari</button>
        {q && <Link href={path} className="button secondary">Hapus filter</Link>}
      </form>
      {matches.length === 0 ? <div className="empty-log">
        <Users size={28}/><strong>{q ? "Murid tidak ditemukan" : "Belum ada murid terverifikasi"}</strong>
        {q && <p>Coba nama atau alamat email lain.</p>}
      </div> : <>
        {q && <p className="muted">{matches.length} murid ditemukan</p>}
        <ul className={styles.rows}>
          {matches.slice(from, from + PAGE_SIZE).map((student) => <li key={student.id}>
            <Link className={styles.student} prefetch={false} href={{ pathname: path, query: { q, halaman, murid: student.id } }}>
              <div><strong>{student.name}</strong><p className="muted">{student.email}</p></div>
              <dl>
                <div><dt>Tryout selesai</dt><dd>{student.completed}</dd></div>
                <div><dt>Skor terakhir</dt><dd>{student.latest === null ? "—" : `${student.latest} / 100`}</dd></div>
              </dl>
              <ChevronRight size={17} aria-label="Lihat riwayat"/>
            </Link>
          </li>)}
        </ul>
        <Pagination page={halaman} total={matches.length} query={{ q }}/>
      </>}
    </section>
  </main>;
}
