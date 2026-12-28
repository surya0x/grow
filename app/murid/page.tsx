import Link from "next/link";
import { notFound } from "next/navigation";
import { startCycleAttempt } from "@/app/murid/tryout/actions";
import { canSeeResult, requireStudent } from "@/lib/auth";
import {
  COMPARISON_REQUIREMENT, compareCycle, comparisonChange, comparisonScore, dateLabel, monthLabel, noWeakTopics, PHASE_LABELS,
  score, summarize, topicHeading, topicReviewLabel,
  type CyclePhase, type ResultItem,
} from "@/lib/results";
import { service } from "@/lib/supabase";
import { dayLabel, timeRange } from "@/lib/les";
import { ArrowRight, CalendarDays, CalendarRange, ChevronDown, Clock3, FileText, GraduationCap, History } from "lucide-react";
import { OpeningCountdown } from "./opening-countdown";
import styles from "./dashboard.module.css";

const PAGE_SIZE = 20;

type Package = { id: string; published: boolean; duration_minutes: number; question_count: number };
type ActiveAttempt = { id: string; cycle_id: string | null; title: string; subject: string; deadline_at: string };
type HistoryEntry = { id: string; title: string; subject: string; phase: CyclePhase | null; finished_at: string; correct_count: number; question_count: number };
type AssignedCycle = { id: string; name: string; report_month: string; subject: string } & Record<
  `${CyclePhase}_package_id` | `${CyclePhase}_open` | `${CyclePhase}_close` | `${CyclePhase}_title`, string
> & Record<`${CyclePhase}_attempt_id` | `${CyclePhase}_finished_at`, string | null>;
type FinishedAttempt = { id: string; result: ResultItem[] };
type Lesson = { id: string; subject: string; tutor: string; starts_at: string; ends_at: string; place: string; meeting_url: string | null };

const PHASES = ["awal", "akhir"] as const;

function PhaseCard({ cycle, phase, pack, active, now, graded }: {
  cycle: AssignedCycle;
  phase: CyclePhase;
  pack?: Package;
  active?: ActiveAttempt;
  now: number;
  /** False while a finished tryout waits for an admin to release its score. */
  graded: boolean;
}) {
  const label = PHASE_LABELS[phase];
  const opens = cycle[`${phase}_open`];
  const closes = cycle[`${phase}_close`];
  const attemptId = cycle[`${phase}_attempt_id`];
  const finishedAt = cycle[`${phase}_finished_at`];
  const remainingMs = Date.parse(opens) - now;
  const status = remainingMs > 0 ? "Belum dibuka" : now < Date.parse(closes) ? "Terbuka" : "Ditutup";
  return (
    <section className={styles.phase} aria-labelledby={`${cycle.id}-${phase}`}>
      <div className={styles.row}>
        <h4 id={`${cycle.id}-${phase}`}>{label}</h4>
        <span className={styles.status} data-open={!!attemptId || (status === "Terbuka" && pack?.published)}>
          {attemptId ? finishedAt ? "Selesai" : "Sedang berjalan" : status}
        </span>
      </div>
      <p>{cycle[`${phase}_title`]}</p>
      {pack && <p className={styles.meta}><FileText size={15}/>{pack.question_count} soal <Clock3 size={15}/>{pack.duration_minutes} menit</p>}
      <dl>
        <div><dt>Buka</dt><dd><time dateTime={opens}>{dateLabel(opens)}</time></dd></div>
        <div><dt>Tutup</dt><dd><time dateTime={closes}>{dateLabel(closes)}</time></dd></div>
      </dl>
      {!attemptId && remainingMs > 0 && <OpeningCountdown key={remainingMs} remainingMs={remainingMs} />}
      {attemptId ? (
        finishedAt && !graded ? <p className="muted">Sudah dikumpulkan. Nilainya muncul setelah diperiksa Grow.</p>
        : finishedAt ? (
          <Link className="button secondary" href={`/murid/hasil/${attemptId}`}>Lihat hasil {label}</Link>
        ) : (
          <>
            {active && <p className="muted">Batas waktu pengerjaan: {dateLabel(active.deadline_at)}</p>}
            <Link className="button" href={`/murid/tryout/${attemptId}`}>Lanjutkan {label}</Link>
          </>
        )
      ) : status === "Terbuka" && (
        pack?.published ? (
          <details>
            <summary>Siapkan {label}<ChevronDown size={17}/></summary>
            <form action={startCycleAttempt} className="stack">
              <input type="hidden" name="cycleId" value={cycle.id} />
              <input type="hidden" name="phase" value={phase} />
              <p>Waktu terus berjalan setelah kamu mulai, meskipun halaman ditutup.</p>
              <button className="button" type="submit">Mulai {label}</button>
            </form>
          </details>
        ) : <p className="muted">Paket tidak tersedia.</p>
      )}
    </section>
  );
}

export default async function StudentDashboard({ searchParams }: { searchParams: Promise<{ halaman?: string; tryout?: string }> }) {
  const user = await requireStudent();
  const { halaman, tryout } = await searchParams;
  const page = Number(halaman ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100_000_000) notFound();
  const from = (page - 1) * PAGE_SIZE;
  const db = service();
  const expiry = await db.rpc("finish_expired", { p_user: user.id });
  if (expiry.error) throw expiry.error;

  const [assigned, active, history, lessons] = await Promise.all([
    db.rpc("student_grow_cycles", { p_user: user.id }),
    db.from("attempts")
      .select("id, cycle_id, title, subject, deadline_at")
      .eq("user_id", user.id)
      .is("finished_at", null)
      .order("deadline_at")
      .returns<ActiveAttempt[]>(),
    db.from("attempts")
      .select("id, title, subject, phase, finished_at, correct_count, question_count", { count: "exact" })
      .eq("user_id", user.id)
      .not("finished_at", "is", null)
      .order("finished_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .returns<HistoryEntry[]>(),
    db.rpc("student_lessons", { p_user: user.id }),
  ]);
  if (assigned.error) throw assigned.error;
  if (active.error) throw active.error;
  if (history.error?.code === "PGRST103") notFound();
  if (history.error) throw history.error;
  if (lessons.error) throw lessons.error;
  const upcoming = (lessons.data ?? []) as Lesson[];

  const cycles = assigned.data as AssignedCycle[];
  const packageIds = new Set<string>();
  const finishedIds: string[] = [];
  for (const cycle of cycles) {
    for (const phase of PHASES) {
      packageIds.add(cycle[`${phase}_package_id`]);
      const id = cycle[`${phase}_attempt_id`];
      if (id && cycle[`${phase}_finished_at`] && canSeeResult(user, id)) finishedIds.push(id);
    }
  }
  const [packages, finished] = await Promise.all([
    packageIds.size > 0 ? db.from("packages")
      .select("id, published, duration_minutes, question_count")
      .in("id", [...packageIds])
      .returns<Package[]>() : null,
    finishedIds.length > 0 ? db.from("attempt_outcomes")
      .select("id, result")
      .eq("user_id", user.id)
      .not("finished_at", "is", null)
      .in("id", finishedIds)
      .returns<FinishedAttempt[]>() : null,
  ]);
  if (packages?.error) throw packages.error;
  if (finished?.error) throw finished.error;

  const packageById = new Map(packages?.data.map((pack) => [pack.id, pack]));
  const resultById = new Map(finished?.data.map(({ id, result }) => [id, result]));
  const activeById = new Map(active.data.map((attempt) => [attempt.id, attempt]));
  const legacyAttempts = active.data.filter((attempt) => !attempt.cycle_id);
  const now = Date.now();

  return (
    <main className={`shell stack ${styles.dashboard}`}>
      <header className={`${styles.welcome} motion-enter`}>
        <p className="eyebrow">RUANG MURID</p>
        <h1>{user.link ? `Halo, ${user.link.name}` : upcoming.length > 0 ? "Belajar saya" : "Tryout saya"}</h1>
        {user.email && <p>{user.email}</p>}
        <div className={styles.shortcuts}>
          {active.data[0] && <Link className="button" href={`/murid/tryout/${active.data[0].id}`}>Lanjutkan tryout <ArrowRight size={16}/></Link>}
          <a href="#riwayat"><History size={16}/>Riwayat dan hasil ({history.count ?? 0})</a>
        </div>
      </header>

      {tryout === "jadwal" && <p className="notice" role="status">Tryout belum dapat dimulai. Periksa kembali jadwal dan ketersediaan paket.</p>}

      {upcoming.length > 0 && <section className={`stack ${styles.history}`} aria-labelledby="kelas-les">
        <h2 id="kelas-les"><GraduationCap/>Kelas les berikutnya</h2>
        <ul>
          {upcoming.map((lesson) => <li key={lesson.id} className={styles.lesson}>
            <div>
              <strong>{lesson.subject} · {lesson.tutor}</strong>
              <p>{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB</p>
              {lesson.place && <p>{lesson.place}</p>}
            </div>
            {lesson.meeting_url && <a className="button secondary" href={lesson.meeting_url} target="_blank" rel="noreferrer">Buka kelas</a>}
          </li>)}
        </ul>
      </section>}

      <section className="stack" aria-labelledby="jadwal-tryout">
        <h2 id="jadwal-tryout"><CalendarDays/>Jadwal tryout</h2>
        {cycles.length === 0 && <div className={styles.empty}>
          <CalendarRange size={42} strokeWidth={1.45}/>
          <h3>Belum ada jadwal</h3>
          <p>Jadwal akan muncul setelah pengajar menambahkanmu ke tryout.{!user.link && " Pastikan email di atas sama dengan yang kamu berikan ke Grow."}</p>
        </div>}
        {cycles.map((cycle) => {
          const awal = cycle.awal_attempt_id ? resultById.get(cycle.awal_attempt_id) : undefined;
          const akhir = cycle.akhir_attempt_id ? resultById.get(cycle.akhir_attempt_id) : undefined;
          const comparison = compareCycle(awal, akhir);
          const latest = akhir ?? awal;
          const summary = latest && summarize(latest);
          return (
            <article className={`stack ${styles.cycle}`} key={cycle.id}>
              <header>
                <p className="muted">{cycle.subject} · {monthLabel(cycle.report_month)}</p>
                <h3>{cycle.name}</h3>
              </header>
              <div className={styles.phases}>
                {PHASES.map((phase) => {
                  const id = cycle[`${phase}_attempt_id`];
                  return <PhaseCard key={phase} cycle={cycle} phase={phase} pack={packageById.get(cycle[`${phase}_package_id`])} active={id ? activeById.get(id) : undefined} now={now} graded={!id || canSeeResult(user, id)} />;
                })}
              </div>
              {summary && <section className={styles.review} aria-labelledby={`${cycle.id}-hasil`}>
                <h4 id={`${cycle.id}-hasil`}>Perkembangan nilai</h4>
                <div className={styles.values}>
                  <p>Awal <strong>{comparisonScore(comparison.awal)}</strong></p>
                  <p>Akhir <strong>{comparisonScore(comparison.akhir)}</strong></p>
                  {comparison.change !== null && <p>Perubahan <strong>{comparisonChange(comparison.change)}</strong></p>}
                </div>
                {comparison.change === null && <p className="muted">{COMPARISON_REQUIREMENT}</p>}
                <div>
                  <p><strong>{topicHeading(summary)} · {akhir ? PHASE_LABELS.akhir : PHASE_LABELS.awal}</strong></p>
                  {summary.weakTopics.length === 0 ? <p className="muted">{noWeakTopics(summary.hasAnswered)}</p> : (
                    <ul>{summary.weakTopics.map((topic) => (
                      <li key={topic.name}><strong>{topic.name}</strong>: {topicReviewLabel(topic)}</li>
                    ))}</ul>
                  )}
                </div>
              </section>}
            </article>
          );
        })}
      </section>

      {legacyAttempts.length > 0 && (
        <section className="stack" aria-labelledby="lanjutkan">
          <h2 id="lanjutkan">Tryout sebelumnya yang masih berjalan</h2>
          <div className="grid">
            {legacyAttempts.map((attempt) => (
              <article className="card stack" key={attempt.id}>
                <p className="eyebrow">{attempt.subject}</p>
                <h3>{attempt.title}</h3>
                <p className="muted">Batas waktu: {dateLabel(attempt.deadline_at)}</p>
                <Link className="button" href={`/murid/tryout/${attempt.id}`}>Lanjutkan</Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className={`stack ${styles.history}`} aria-labelledby="riwayat">
        <h2 id="riwayat"><History/>Riwayat dan hasil</h2>
        {history.data.length === 0 ? <p className="muted">Setelah tryout selesai, buka hasil di sini untuk melihat nilai, topik yang perlu diulang, dan mengunduh PDF.</p> : (
          <ul>
            {history.data.map(entry => <li key={entry.id}>
              <Link href={`/murid/hasil/${entry.id}`}>
                <div><strong>{entry.title}</strong><p>{entry.phase ? PHASE_LABELS[entry.phase] : entry.subject} · {dateLabel(entry.finished_at)}</p></div>
                {canSeeResult(user, entry.id)
                  ? <span>{score({ correct: entry.correct_count, total: entry.question_count })} <small>/ 100</small></span>
                  : <p>Sedang diperiksa</p>}
                <ArrowRight size={18} aria-label="Lihat hasil"/>
              </Link>
            </li>)}
          </ul>
        )}
        {(page > 1 || from + PAGE_SIZE < (history.count ?? 0)) && (
          <nav className="grid" aria-label="Halaman riwayat">
            {page > 1 && <Link href={`/murid?halaman=${page - 1}#riwayat`}>Sebelumnya</Link>}
            <span>Halaman {page}</span>
            {from + PAGE_SIZE < (history.count ?? 0) && <Link href={`/murid?halaman=${page + 1}#riwayat`}>Berikutnya</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
