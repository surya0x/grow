import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle, ArrowLeft, ChartNoAxesCombined, CheckCircle2, ChevronDown, ChevronRight, Clock3, Download, FileText, Layers, Lightbulb, Printer, SlidersHorizontal, User, Users,
} from "lucide-react";
import { validAttemptId } from "@/app/murid/tryout/exam-data";
import { requireAdmin } from "@/lib/auth";
import {
  analyzeOutcomes, COMPARISON_REQUIREMENT, compareCycle, comparisonChange, comparisonScore, competencyBreakdown,
  countStatuses, dateLabel, describeAttempt, formatDuration, noWeakTopics, PHASE_LABELS, phaseAggregate,
  score, summarize, topicBreakdown, topicHeading,
  type CyclePhase, type DescriptiveInsight, type DomainCompetencyGroup, type FormatStat, type OutcomeSample,
  type PhaseSummary, type ResultItem,
} from "@/lib/results";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import styles from "../admin-tools.module.css";
import { currentMonth, isMonth, monthLabel, subjects } from "../jadwal/dates";
import { ScoreQuestionHero, type DetailedQuestion } from "./question-map";

type Topic = { topic: string; awal: number; akhir: number; awal_correct: number; akhir_correct: number; total: number };
type Progress = { paired: number; awal_only: number; akhir_only: number; neither: number; awal: number | null; akhir: number | null; topics: Topic[] };
type CycleRow = { id: string; name: string; report_month: string; subject: string };
type MemberRow = { cycle_id: string; user_id: string };
type AttemptRow = {
  id: string;
  user_id: string;
  cycle_id: string | null;
  phase: CyclePhase | null;
  title: string;
  subject: string;
  started_at: string;
  finished_at: string | null;
  finish_reason: "manual" | "expired" | null;
  correct_count: number | null;
  question_count: number;
  result?: DetailedQuestion[] | null;
};
type OutcomeRow = {
  id: string;
  user_id: string;
  cycle_id: string | null;
  phase: CyclePhase | null;
  title: string;
  subject: string;
  finished_at: string;
  result: ResultItem[];
};
type PhaseFilter = "semua" | CyclePhase;

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const number = new Intl.NumberFormat("id-ID");
const pct = (value: number) => percent.format(value / 100);
const phases = [
  { label: "Awal", key: "awal", color: styles.awal },
  { label: "Akhir", key: "akhir", color: styles.akhir },
] as const;

function ProgressCharts({ awal, akhir, topics }: { awal: number; akhir: number; topics: Topic[] }) {
  const means = { awal, akhir };
  return (
    <div className="stack motion-enter">
      <section className="card stack" aria-labelledby="mean-heading">
        <h2 id="mean-heading">Rata-rata skor latihan (Berpasangan)</h2>
        <div className={styles.meanChart} aria-hidden="true">
          <div className={styles.axis}><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
          <div className={styles.meanPlot}>
            {phases.map(({ key, color }) => (
              <div className={styles.columnTrack} key={key}>
                <div className={`${styles.fill} ${color}`} style={{ height: `${means[key]}%` }} />
              </div>
            ))}
          </div>
          <div className={styles.meanLabels}>
            {phases.map(({ label, key, color }) => (
              <p key={key}><span className={`${styles.swatch} ${color}`} />{label} <strong>{pct(means[key])}</strong></p>
            ))}
          </div>
        </div>

        {topics.length > 0 && (
          <>
            <h3>Capaian per topik</h3>
            <ul className={styles.topicChart} aria-hidden="true">
              {topics.map((topic) => (
                <li key={topic.topic}>
                  <p><strong>{topic.topic}</strong> <small className="muted">· {number.format(topic.total)} soal per fase</small></p>
                  {phases.map(({ label, key, color }) => (
                    <div className={styles.topicRow} key={key}>
                      <span>{label}</span>
                      <div className={styles.track}><div className={`${styles.fill} ${color}`} style={{ width: `${topic[key]}%` }} /></div>
                      <strong>{pct(topic[key])}</strong>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="table-wrap" role="region" aria-label="Tabel hasil pasangan" tabIndex={0}>
          <table className={`${styles.resultsTable} responsive-table`}>
            <caption>Perbandingan Awal dan Akhir untuk murid yang sama</caption>
            <thead><tr><th scope="col">Cakupan</th><th scope="col">Awal</th><th scope="col">Akhir</th><th scope="col">Soal per fase</th></tr></thead>
            <tbody>
              <tr><th scope="row">Rata-rata skor</th><td data-label="Awal">{pct(awal)}</td><td data-label="Akhir">{pct(akhir)}</td><td data-label="Soal per fase">—</td></tr>
              {topics.map((topic) => (
                <tr key={topic.topic}>
                  <th scope="row">{topic.topic}</th>
                  <td data-label="Awal">{pct(topic.awal)} ({number.format(topic.awal_correct)} benar)</td>
                  <td data-label="Akhir">{pct(topic.akhir)} ({number.format(topic.akhir_correct)} benar)</td>
                  <td data-label="Soal per fase">{number.format(topic.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SinglePhaseChart({ phase, summary, note }: { phase: CyclePhase; summary: PhaseSummary; note?: string }) {
  const color = phase === "awal" ? styles.awal : styles.akhir;
  return (
    <section className="card stack motion-enter" aria-labelledby={`phase-summary-${phase}`}>
      <div className={styles.headingRow}>
        <div>
          <h2 id={`phase-summary-${phase}`}>Capaian {PHASE_LABELS[phase]}</h2>
          {note && <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{note}</p>}
        </div>
        <div className={styles.actions}>
          <span className={`${styles.chip} ${styles.chipBlue}`}>Rata-rata {pct(summary.average)}</span>
          <span className={styles.chip}>{number.format(summary.count)} murid selesai</span>
        </div>
      </div>

      <ul className={styles.topicChart} aria-label={`Capaian per topik ${PHASE_LABELS[phase]}`}>
        {summary.topics.map((topic) => (
          <li key={topic.topic}>
            <div className={styles.headingRow}>
              <strong>{topic.topic}</strong>
              <small className="muted">{number.format(topic.correct)} / {number.format(topic.total)} soal benar</small>
            </div>
            <div className={styles.topicRow}>
              <span>{phase === "awal" ? "Awal" : "Akhir"}</span>
              <div className={styles.track}>
                <div className={`${styles.fill} ${color}`} style={{ width: `${topic.accuracy}%` }} />
              </div>
              <strong>{pct(topic.accuracy)}</strong>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DescriptiveCard({
  title,
  narrative,
  durationSeconds,
  formatStats,
}: {
  title: string;
  narrative: DescriptiveInsight;
  durationSeconds: number | null;
  formatStats?: FormatStat[];
}) {
  return (
    <section className="narrative-card motion-enter" aria-label={title}>
      <div className="analysis-head">
        <h3><FileText size={15} className="tone-blue" />{title}</h3>
        {durationSeconds !== null && (
          <span className="narrative-meta">
            <Clock3 size={13} />
            Durasi {formatDuration(durationSeconds)}
          </span>
        )}
      </div>
      <p className="narrative-lead">{narrative.headline}</p>
      <div className="narrative-cols">
        <div>
          <h4>Temuan utama</h4>
          <ul>
            {narrative.findings.map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        </div>
        <div>
          <h4><Lightbulb size={14} />Rekomendasi pengajar</h4>
          <ul>
            {narrative.recommendations.map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        </div>
      </div>
      {formatStats && formatStats.length > 0 && (
        <div className="stack" style={{ gap: 8, paddingTop: 10, borderTop: "1px solid #e4eaf7" }}>
          <h4 style={{ display: "flex", alignItems: "center", gap: 6, margin: 0, fontSize: 12.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".035em", color: "var(--muted)" }}>
            <Layers size={14} className="tone-blue" />Akurasi per bentuk soal
          </h4>
          <div className={styles.formatGrid}>
            {formatStats.map((f) => {
              const wrongPct = f.total ? (100 * f.wrong) / f.total : 0;
              return (
                <div key={f.type} className={styles.formatBox}>
                  <div className={styles.formatHead}>
                    <span>{f.label}</span>
                    <small className="muted">{f.total} soal</small>
                  </div>
                  <strong>{pct(f.accuracy)}</strong>
                  <div className={styles.splitBar} aria-hidden="true">
                    <span className={styles.segCorrect} style={{ width: `${f.accuracy}%` }} />
                    <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
                  </div>
                  <dl className={styles.formatCounts}>
                    <div><dt>Benar</dt><dd className={styles.valCorrect}>{f.correct}</dd></div>
                    <div><dt>Salah</dt><dd className={styles.valWrong}>{f.wrong}</dd></div>
                    <div><dt>Kosong</dt><dd>{f.empty}</dd></div>
                  </dl>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function CompetencySection({
  title,
  groups,
  subtitle,
  perStudent = false,
}: {
  title: string;
  groups: DomainCompetencyGroup[];
  subtitle?: string;
  perStudent?: boolean;
}) {
  const totalSubelements = groups.reduce((acc, g) => acc + g.subelements.length, 0);
  const statusLabel = { correct: "Benar", wrong: "Salah", empty: "Kosong" } as const;
  return (
    <section className="card stack" aria-labelledby="breakdown-materi">
      <div className={styles.headingRow}>
        <div>
          <h2 id="breakdown-materi">{title}</h2>
          {subtitle && <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{subtitle}</p>}
        </div>
        <div className={styles.actions}>
          <span className={`${styles.chip} ${styles.chipBlue}`}>{groups.length} elemen utama</span>
          <span className={styles.chip}>{totalSubelements} sub-elemen kompetensi</span>
        </div>
      </div>

      {/* Top domain summary cards */}
      <div className={styles.domainOverview}>
        {groups.map((d) => {
          const wrongPct = d.total ? (100 * d.wrong) / d.total : 0;
          return (
            <div key={d.domain} className={styles.formatBox}>
              <div className={styles.formatHead}>
                <span>{d.domain}</span>
                <small className="muted">{d.total} soal</small>
              </div>
              <strong>{d.total > 0 ? pct(d.accuracy) : "—"}</strong>
              <div className={styles.splitBar} aria-hidden="true">
                <span className={styles.segCorrect} style={{ width: `${d.accuracy}%` }} />
                <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
              </div>
              <dl className={styles.formatCounts}>
                <div><dt>Benar</dt><dd className={styles.valCorrect}>{d.correct}</dd></div>
                <div><dt>Salah</dt><dd className={styles.valWrong}>{d.wrong}</dd></div>
                <div><dt>Kosong</dt><dd>{d.empty}</dd></div>
              </dl>
            </div>
          );
        })}
      </div>

      {/* Official TKA Competency Framework grouped by Elemen -> Sub-elemen */}
      <div className={styles.domainGroups}>
        {groups.map((d, dIdx) => {
          const wrongPct = d.total ? (100 * d.wrong) / d.total : 0;
          const testedSubs = d.subelements.filter((s) => s.total > 0).length;
          return (
            <div key={d.domain} className={styles.domainCard}>
              <div className={styles.domainCardHead}>
                <div>
                  <h3>{dIdx + 1}. {d.domain}</h3>
                  <p className="muted" style={{ fontSize: 12.5 }}>
                    {d.subelements.length} sub-elemen{testedSubs < d.subelements.length ? ` (${testedSubs} diujikan)` : ""} · {d.total > 0 ? `${d.correct} benar, ${d.wrong} salah${d.empty > 0 ? `, ${d.empty} kosong` : ""} dari ${d.total} soal` : "Belum ada soal pada paket ini"}
                  </p>
                </div>
                <div className={styles.domainRight}>
                  <strong>{d.total > 0 ? pct(d.accuracy) : "—"}</strong>
                  <div className={styles.splitBar} style={{ width: 96 }} aria-hidden="true">
                    <span className={styles.segCorrect} style={{ width: `${d.accuracy}%` }} />
                    <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
                  </div>
                </div>
              </div>

              <div className="table-wrap" role="region" aria-label={`Kompetensi ${d.domain}`} tabIndex={0}>
                <table className={`${styles.resultsTable} ${styles.competencyTable}`}>
                  <thead>
                    <tr>
                      <th scope="col">Sub-elemen / Submateri</th>
                      <th scope="col">Kompetensi &amp; Analisis Deskriptif</th>
                      <th scope="col">Nomor Soal</th>
                      <th scope="col">Capaian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.subelements.map((sub) => {
                      const subWrongPct = sub.total ? (100 * sub.wrong) / sub.total : 0;
                      const untested = sub.total === 0;
                      return (
                        <tr key={sub.subelement}>
                          <th scope="row" className={styles.subCol}>
                            <strong>{sub.subelement}</strong>
                            {sub.subtopics.length > 0 ? (
                              <ul className={styles.subTags}>
                                {sub.subtopics.map((st) => (
                                  <li key={st.name}>
                                    <span>{st.name}</span>
                                    <small>{st.correct}/{st.total}</small>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="muted" style={{ fontSize: 12, marginTop: 6, fontWeight: 550 }}>
                                Belum ada soal pada paket ini
                              </p>
                            )}
                          </th>
                          <td className={styles.compCol} data-label="Kompetensi & Analisis">
                            <p className={styles.compSpec}>{sub.competency}</p>
                            <p
                              className={styles.compAnalysis}
                              data-tone={untested ? "none" : sub.review === 0 ? "ok" : sub.correct === 0 ? "low" : "mid"}
                            >
                              {sub.analysisText}
                            </p>
                          </td>
                          <td className={styles.numCol} data-label="Nomor Soal">
                            {untested ? (
                              <span className={styles.chip}>Belum diujikan</span>
                            ) : (
                              <div className={styles.miniDots}>
                                {perStudent
                                  ? sub.questions.map((q) => (
                                      <span
                                        key={`${q.number}-${q.topic}`}
                                        className={styles.miniDot}
                                        data-status={q.status}
                                        title={`Soal ${q.number} · ${q.topic} · ${statusLabel[q.status]}`}
                                        aria-label={`Soal ${q.number}, ${statusLabel[q.status]}`}
                                      >
                                        {q.number}
                                      </span>
                                    ))
                                  : sub.questionNumbers.map((num) => (
                                      <span key={num} className={styles.numPill}>No. {num}</span>
                                    ))}
                              </div>
                            )}
                          </td>
                          <td className={styles.scoreCol} data-label="Capaian">
                            {untested ? (
                              <div className={styles.compScore}>
                                <strong className="muted">—</strong>
                                <small className="muted">0 soal pada paket ini</small>
                              </div>
                            ) : (
                              <div className={styles.compScore}>
                                <strong>{pct(sub.accuracy)}</strong>
                                <div className={styles.splitBar} aria-hidden="true">
                                  <span className={styles.segCorrect} style={{ width: `${sub.accuracy}%` }} />
                                  <span className={styles.segWrong} style={{ width: `${subWrongPct}%` }} />
                                </div>
                                <small className="muted">
                                  <b className={styles.valCorrect}>{sub.correct}</b> benar · <b className={styles.valWrong}>{sub.wrong}</b> salah{sub.empty > 0 ? ` · ${sub.empty} kosong` : ""}
                                </small>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PhaseResultCell({
  attempt,
  outcome,
  href,
}: {
  attempt?: AttemptRow;
  outcome?: OutcomeRow;
  href: string;
}) {
  if (!attempt) {
    return <span className={styles.chip}>Belum mulai</span>;
  }
  if (!attempt.finished_at) {
    return <span className={`${styles.chip} ${styles.chipAmber}`}>Sedang berjalan</span>;
  }
  const points = score({ correct: attempt.correct_count ?? 0, total: attempt.question_count });
  const counts = outcome ? countStatuses(outcome.result) : null;
  const emptyOnly = counts ? !counts.hasAnswered : false;
  return (
    <div className={styles.resultCell}>
      <Link href={href} className={styles.scoreLink}>
        <strong>{points} / 100</strong>
        <ChevronRight size={14} />
      </Link>
      <small className="muted">
        {emptyOnly
          ? "Kosong (0 terjawab)"
          : `${attempt.correct_count ?? 0}/${attempt.question_count} benar · ${dateLabel(attempt.finished_at)}`}
      </small>
    </div>
  );
}

async function AttemptDetail({
  attemptId,
  backHref,
}: {
  attemptId: string;
  backHref: string;
}) {
  if (!validAttemptId(attemptId)) notFound();
  const db = service();

  const [attemptRes, students] = await Promise.all([
    db.from("attempts")
      .select("id, user_id, cycle_id, phase, title, subject, started_at, finished_at, finish_reason, correct_count, question_count, result")
      .eq("id", attemptId)
      .not("finished_at", "is", null)
      .maybeSingle<AttemptRow>(),
    loadStudents(),
  ]);
  if (attemptRes.error) throw attemptRes.error;
  const attempt = attemptRes.data;
  if (!attempt || !attempt.finished_at) notFound();

  const [cycleRes, otherRes] = await Promise.all([
    attempt.cycle_id
      ? db.from("cycles").select("id, name, report_month, subject").eq("id", attempt.cycle_id).maybeSingle<CycleRow>()
      : null,
    attempt.cycle_id && attempt.phase
      ? db.from("attempt_outcomes")
          .select("id, user_id, cycle_id, phase, title, subject, finished_at, result")
          .eq("user_id", attempt.user_id)
          .eq("cycle_id", attempt.cycle_id)
          .eq("phase", attempt.phase === "awal" ? "akhir" : "awal")
          .not("finished_at", "is", null)
          .maybeSingle<OutcomeRow>()
      : null,
  ]);
  if (cycleRes?.error) throw cycleRes.error;
  if (otherRes?.error) throw otherRes.error;

  const student = students.find((s) => s.id === attempt.user_id);
  const detailedItems: DetailedQuestion[] = Array.isArray(attempt.result) ? attempt.result : [];
  const typedItems: ResultItem[] = detailedItems.map((item, idx) => ({
    topic: item.topic,
    status: item.status,
    type: item.type,
    number: item.number ?? idx + 1,
  }));
  const outcome = {
    id: attempt.id,
    user_id: attempt.user_id,
    cycle_id: attempt.cycle_id,
    phase: attempt.phase,
    title: attempt.title,
    subject: attempt.subject,
    finished_at: attempt.finished_at,
    result: typedItems,
  };
  const summary = summarize(typedItems);
  const counts = countStatuses(typedItems);
  const topics = topicBreakdown(typedItems, outcome.subject);
  const competencies = competencyBreakdown(typedItems, outcome.subject);
  const other = otherRes?.data ?? null;
  const comparison = outcome.cycle_id && outcome.phase
    ? outcome.phase === "awal"
      ? compareCycle(outcome.result, other?.result)
      : compareCycle(other?.result, outcome.result)
    : null;
  const detailInsight = describeAttempt(
    {
      id: outcome.id,
      user_id: outcome.user_id,
      title: outcome.title,
      subject: outcome.subject,
      phase: outcome.phase,
      started_at: attempt.started_at,
      finished_at: outcome.finished_at,
      finish_reason: attempt.finish_reason,
      result: typedItems,
    },
    student?.name ?? "Murid",
    comparison,
  );
  const backUrl = new URL(backHref, "http://localhost");
  const otherHref = other
    ? `/admin/hasil?bulan=${backUrl.searchParams.get("bulan") ?? currentMonth()}&mapel=${encodeURIComponent(outcome.subject)}&hasil=${other.id}`
    : null;

  const weakTopicsList = topics.filter((t) => t.review > 0);

  return (
    <main className="shell stack">
      <header className="overview-head">
        <div>
          <div className={styles.actions} style={{ marginBottom: 4 }}>
            <span className={`${styles.chip} ${styles.chipBlue}`}>
              {outcome.phase ? PHASE_LABELS[outcome.phase] : "Tryout"}
            </span>
            {cycleRes?.data && <span className={styles.chip}>{cycleRes.data.name}</span>}
            <span className={styles.chip}>
              {attempt.finish_reason === "expired" ? "Waktu habis" : "Dikumpulkan"}
            </span>
          </div>
          <h1>{student?.name ?? "Murid"}</h1>
          <p className="muted">
            {student?.email ? `${student.email} · ` : ""}
            Selesai {dateLabel(outcome.finished_at)}
          </p>
        </div>
        <div className={styles.actions}>
          <a
            href={`/admin/hasil/pdf?hasil=${encodeURIComponent(outcome.id)}&mode=cetak`}
            target="_blank"
            rel="noopener noreferrer"
            className="button secondary"
          >
            <Printer size={15} />
            Cetak PDF
          </a>
          <a
            href={`/admin/hasil/pdf?hasil=${encodeURIComponent(outcome.id)}`}
            className="button"
          >
            <Download size={15} />
            Unduh PDF
          </a>
          {student && (
            <Link href={`/admin/murid?murid=${student.id}`} className="button secondary">
              <User size={15} />
              Profil murid
            </Link>
          )}
          <Link href={backHref} className="button secondary">
            <ArrowLeft size={15} />
            Kembali ke hasil
          </Link>
        </div>
      </header>

      <ScoreQuestionHero
        eyebrow={`SMP/MTs Kelas 9 · ${outcome.subject}${outcome.phase ? ` · ${PHASE_LABELS[outcome.phase]}` : ""}`}
        title={outcome.title}
        scorePoints={summary.score}
        correct={counts.correct}
        wrong={counts.wrong}
        empty={counts.empty}
        durationSeconds={detailInsight.durationSeconds}
        items={detailedItems}
      />

      {/* Reference-style 2-column breakdown: Per bentuk soal & Topik yang perlu diulang */}
      <div className={styles.columns}>
        <section className="card stack" aria-labelledby="per-bentuk-soal">
          <div className={styles.headingRow}>
            <h2 id="per-bentuk-soal">Per bentuk soal</h2>
            <span className={styles.chip}>{counts.total} soal</span>
          </div>
          <ul className={styles.breakdownBars}>
            {detailInsight.formatStats.map((f) => {
              const wrongPct = f.total ? (100 * f.wrong) / f.total : 0;
              return (
                <li key={f.type}>
                  <div className={styles.breakdownHead}>
                    <strong>{f.label}</strong>
                    <span>
                      <b className={styles.valCorrect}>{f.correct}</b>/{f.total} benar
                      {" · "}
                      <b className={styles.valWrong}>{f.wrong}</b> salah
                      {f.empty > 0 ? ` · ${f.empty} kosong` : ""}
                    </span>
                  </div>
                  <div className={styles.splitBar} aria-hidden="true">
                    <span className={styles.segCorrect} style={{ width: `${f.accuracy}%` }} />
                    <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card stack" aria-labelledby="topik-perlu-diulang">
          <div className={styles.headingRow}>
            <div>
              <h2 id="topik-perlu-diulang">Topik yang perlu diulang</h2>
              <p className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                Diurutkan dari akurasi terendah dan jumlah soal salah/kosong terbanyak.
              </p>
            </div>
            <span className={styles.chip}>{weakTopicsList.length} dari {topics.length} topik</span>
          </div>
          {!counts.hasAnswered ? (
            <p className="muted">{noWeakTopics(false)}</p>
          ) : weakTopicsList.length === 0 ? (
            <div className="empty-log">
              <CheckCircle2 size={24} />
              <strong>Semua topik tuntas</strong>
              <p>Seluruh soal dijawab dengan benar.</p>
            </div>
          ) : (
            <>
              <ul className={styles.breakdownBars}>
                {weakTopicsList.slice(0, 6).map((t) => {
                  const wrongPct = t.total ? (100 * t.wrong) / t.total : 0;
                  return (
                    <li key={t.name}>
                      <div className={styles.breakdownHead}>
                        <strong>{t.name}</strong>
                        <span>
                          <b className={styles.valCorrect}>{t.correct}</b>/{t.total} benar
                          {t.wrong > 0 ? <> · <b className={styles.valWrong}>{t.wrong}</b> salah</> : null}
                          {t.empty > 0 ? ` · ${t.empty} kosong` : ""}
                        </span>
                      </div>
                      <div className={styles.splitBar} aria-hidden="true">
                        <span className={styles.segCorrect} style={{ width: `${t.accuracy}%` }} />
                        <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {weakTopicsList.length > 6 && (
                <details className={styles.accordion}>
                  <summary>
                    <span>Lihat {weakTopicsList.length - 6} topik lainnya yang perlu diulang</span>
                    <ChevronDown size={15} className={styles.accordionChevron} />
                  </summary>
                  <div className={styles.accordionBody}>
                    <ul className={styles.breakdownBars}>
                      {weakTopicsList.slice(6).map((t) => {
                        const wrongPct = t.total ? (100 * t.wrong) / t.total : 0;
                        return (
                          <li key={t.name}>
                            <div className={styles.breakdownHead}>
                              <strong>{t.name}</strong>
                              <span>
                                <b className={styles.valCorrect}>{t.correct}</b>/{t.total} benar
                                {t.wrong > 0 ? <> · <b className={styles.valWrong}>{t.wrong}</b> salah</> : null}
                                {t.empty > 0 ? ` · ${t.empty} kosong` : ""}
                              </span>
                            </div>
                            <div className={styles.splitBar} aria-hidden="true">
                              <span className={styles.segCorrect} style={{ width: `${t.accuracy}%` }} />
                              <span className={styles.segWrong} style={{ width: `${wrongPct}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </details>
              )}
            </>
          )}
        </section>
      </div>

      <DescriptiveCard
        title="Analisis deskriptif murid"
        narrative={detailInsight.narrative}
        durationSeconds={detailInsight.durationSeconds}
      />

      {comparison && (
        <section className="card stack" aria-labelledby="detail-perbandingan">
          <div className={styles.headingRow}>
            <h2 id="detail-perbandingan">Perbandingan Awal &amp; Akhir</h2>
            {other && otherHref && other.phase && (
              <Link href={otherHref} className="button secondary">
                Lihat hasil {PHASE_LABELS[other.phase]}
                <ChevronRight size={14} />
              </Link>
            )}
          </div>
          <dl className={`${styles.counts} ${styles.counts3}`}>
            <div><dt>Tryout Awal</dt><dd>{comparisonScore(comparison.awal)}</dd></div>
            <div><dt>Tryout Akhir</dt><dd>{comparisonScore(comparison.akhir)}</dd></div>
            <div><dt>Perubahan</dt><dd>{comparisonChange(comparison.change)}</dd></div>
          </dl>
          {comparison.change === null && <p className="muted">{COMPARISON_REQUIREMENT}</p>}
        </section>
      )}

      {!counts.hasAnswered ? (
        <section className="card stack" aria-labelledby="detail-topik">
          <h2 id="detail-topik">{topicHeading(summary)}</h2>
          <p className="muted">{noWeakTopics(false)}</p>
        </section>
      ) : (
        <CompetencySection
          title="Pemetaan & analisis kompetensi per sub-elemen"
          subtitle={`${topicHeading(summary)} — dipetakan menurut Elemen, Sub-elemen, Kompetensi, dan Nomor Soal aktual.`}
          groups={competencies}
          perStudent
        />
      )}
    </main>
  );
}

export default async function Hasil({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const month = isMonth(params.bulan) ? params.bulan : currentMonth();
  const subject = subjects.find((value) => value === params.mapel) ?? subjects[0];
  const tahap: PhaseFilter = params.tahap === "awal" || params.tahap === "akhir" ? params.tahap : "semua";

  if (typeof params.hasil === "string") {
    const backHref = `/admin/hasil?bulan=${month}&mapel=${encodeURIComponent(subject)}${tahap === "semua" ? "" : `&tahap=${tahap}`}`;
    return <AttemptDetail attemptId={params.hasil} backHref={backHref} />;
  }

  const db = service();
  const reportDate = `${month}-01`;
  const [progressRes, cyclesRes, membersRes, students] = await Promise.all([
    db.rpc("grow_cycle_progress", { p_month: reportDate, p_subject: subject }),
    db.from("cycles")
      .select("id, name, report_month, subject")
      .eq("report_month", reportDate)
      .eq("subject", subject)
      .order("awal_open")
      .returns<CycleRow[]>(),
    db.from("cycle_members")
      .select("cycle_id, user_id")
      .eq("report_month", reportDate)
      .eq("subject", subject)
      .returns<MemberRow[]>(),
    loadStudents(),
  ]);

  const data = progressRes.data as Progress | null;
  if (progressRes.error) {
    console.error("grow_cycle_progress", progressRes.error.code);
  }
  if (cyclesRes.error) throw cyclesRes.error;
  if (membersRes.error) throw membersRes.error;

  const cycleIds = cyclesRes.data.map((c) => c.id);
  const [attemptsRes, outcomesRes] = cycleIds.length > 0
    ? await Promise.all([
        db.from("attempts")
          .select("id, user_id, cycle_id, phase, title, subject, started_at, finished_at, finish_reason, correct_count, question_count")
          .in("cycle_id", cycleIds)
          .returns<AttemptRow[]>(),
        db.from("admin_attempt_summaries")
          .select("id, user_id, cycle_id, phase, title, subject, finished_at, result")
          .in("cycle_id", cycleIds)
          .returns<OutcomeRow[]>(),
      ])
    : [{ data: [] as AttemptRow[], error: null }, { data: [] as OutcomeRow[], error: null }];
  if (attemptsRes.error) throw attemptsRes.error;
  if (outcomesRes.error) throw outcomesRes.error;

  const cycleById = new Map(cyclesRes.data.map((c) => [c.id, c]));
  const studentById = new Map(students.map((s) => [s.id, s]));
  const outcomeById = new Map(outcomesRes.data.map((o) => [o.id, o]));

  // Index attempts by cycle+user+phase
  const attemptMap = new Map<string, AttemptRow>();
  for (const attempt of attemptsRes.data) {
    if (attempt.cycle_id && attempt.phase) {
      attemptMap.set(`${attempt.cycle_id}:${attempt.user_id}:${attempt.phase}`, attempt);
    }
  }

  // Build unified student rows across all enrolled members (plus any attempts whose user may have been recorded)
  const rowKeys = new Set<string>();
  const studentRows: {
    key: string;
    cycle: CycleRow;
    userId: string;
    name: string;
    email: string;
    awal?: AttemptRow;
    akhir?: AttemptRow;
    awalOutcome?: OutcomeRow;
    akhirOutcome?: OutcomeRow;
  }[] = [];

  for (const member of membersRes.data) {
    const cycle = cycleById.get(member.cycle_id);
    if (!cycle) continue;
    const key = `${member.cycle_id}:${member.user_id}`;
    rowKeys.add(key);
    const student = studentById.get(member.user_id);
    const awal = attemptMap.get(`${key}:awal`);
    const akhir = attemptMap.get(`${key}:akhir`);
    studentRows.push({
      key,
      cycle,
      userId: member.user_id,
      name: student?.name ?? "Murid",
      email: student?.email ?? "",
      awal,
      akhir,
      awalOutcome: awal ? outcomeById.get(awal.id) : undefined,
      akhirOutcome: akhir ? outcomeById.get(akhir.id) : undefined,
    });
  }

  studentRows.sort((a, b) => {
    const aDone = Number(Boolean(a.awal?.finished_at)) + Number(Boolean(a.akhir?.finished_at));
    const bDone = Number(Boolean(b.awal?.finished_at)) + Number(Boolean(b.akhir?.finished_at));
    return bDone - aDone || a.name.localeCompare(b.name, "id");
  });

  const visibleRows = studentRows.filter((row) => {
    if (tahap === "awal") return Boolean(row.awal);
    if (tahap === "akhir") return Boolean(row.akhir);
    return true;
  });

  const awalSummary = phaseAggregate(outcomesRes.data.filter((o) => o.phase === "awal").map((o) => o.result));
  const akhirSummary = phaseAggregate(outcomesRes.data.filter((o) => o.phase === "akhir").map((o) => o.result));

  const finishedSamples: OutcomeSample[] = attemptsRes.data
    .filter((a) => Boolean(a.finished_at) && (tahap === "semua" || a.phase === tahap))
    .map((a) => ({
      id: a.id,
      user_id: a.user_id,
      title: a.title,
      subject: a.subject,
      phase: a.phase,
      started_at: a.started_at,
      finished_at: a.finished_at!,
      finish_reason: a.finish_reason,
      result: (a.result ?? outcomeById.get(a.id)?.result ?? []).map((item, idx) => ({
        topic: item.topic,
        status: item.status,
        type: item.type,
        number: item.number ?? idx + 1,
      })),
    }));
  const scopeTitle = tahap === "semua"
    ? `${subject} · ${monthLabel(month)}`
    : `${PHASE_LABELS[tahap]} ${subject} · ${monthLabel(month)}`;
  const overallAnalysis = analyzeOutcomes(finishedSamples, scopeTitle);

  const phaseHref = (next: PhaseFilter) => ({
    pathname: "/admin/hasil",
    query: { bulan: month, mapel: subject, ...(next === "semua" ? {} : { tahap: next }) },
  });
  const detailHref = (attemptId: string) =>
    `/admin/hasil?bulan=${month}&mapel=${encodeURIComponent(subject)}${tahap === "semua" ? "" : `&tahap=${tahap}`}&hasil=${attemptId}`;

  return (
    <main className="shell stack">
      <header className="overview-head">
        <div>
          <h1>Hasil Tryout</h1>
          <p className="muted">Lihat hasil Tryout Awal, Tryout Akhir, rincian per topik tiap murid, dan perbandingan kelompok.</p>
        </div>
        <div className={styles.actions}>
          <a
            href={`/admin/hasil/pdf?bulan=${month}&mapel=${encodeURIComponent(subject)}${tahap === "semua" ? "" : `&tahap=${tahap}`}&mode=cetak`}
            target="_blank"
            rel="noopener noreferrer"
            className="button secondary"
          >
            <Printer size={15} />
            Cetak PDF
          </a>
          <a
            href={`/admin/hasil/pdf?bulan=${month}&mapel=${encodeURIComponent(subject)}${tahap === "semua" ? "" : `&tahap=${tahap}`}`}
            className="button"
          >
            <Download size={15} />
            Unduh PDF
          </a>
        </div>
      </header>

      <form action="/admin/hasil" className={`card ${styles.inline}`} aria-label="Filter hasil tryout">
        <label className={styles.field}>
          Bulan laporan (WIB)
          <input name="bulan" type="month" required defaultValue={month} />
        </label>
        <label className={styles.field}>
          Mata pelajaran
          <select name="mapel" defaultValue={subject}>
            {subjects.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        {tahap !== "semua" && <input type="hidden" name="tahap" value={tahap} />}
        <button className="button">
          <SlidersHorizontal size={14} />
          Tampilkan hasil
        </button>
      </form>

      {progressRes.error ? (
        <p className={styles.alert} data-tone="error" role="alert">
          <AlertCircle size={16} />
          <span>Hasil tidak dapat dimuat. Coba tampilkan kembali.</span>
        </p>
      ) : data && (
        <>
          <section className="card stack" aria-labelledby="participation">
            <div className={styles.headingRow}>
              <h2 id="participation">{subject} · {monthLabel(month)}</h2>
              <span className={`${styles.chip} ${styles.chipBlue}`}>{number.format(studentRows.length)} peserta terdaftar</span>
            </div>
            <dl className={styles.counts}>
              <div><dt>Murid berpasangan</dt><dd>{number.format(data.paired)}</dd></div>
              <div><dt>Hanya Awal</dt><dd>{number.format(data.awal_only)}</dd></div>
              <div><dt>Hanya Akhir</dt><dd>{number.format(data.akhir_only)}</dd></div>
              <div><dt>Belum ada hasil sah</dt><dd>{number.format(data.neither)}</dd></div>
            </dl>
          </section>

          {/* Student-first results list (Awal & Akhir) */}
          <section className="card stack" aria-labelledby="hasil-murid-list">
            <div className={styles.headingRow}>
              <div>
                <h2 id="hasil-murid-list">Hasil per murid</h2>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                  Klik skor murid untuk membuka analisis lengkap, peta soal 1–30, dan cetak PDF per murid.
                </p>
              </div>
              <nav className={styles.segmented} aria-label="Filter tahap tryout">
                {([
                  ["semua", `Semua (${studentRows.length})`],
                  ["awal", `Awal (${studentRows.filter((r) => r.awal).length})`],
                  ["akhir", `Akhir (${studentRows.filter((r) => r.akhir).length})`],
                ] as const).map(([key, label]) => (
                  <Link
                    key={key}
                    href={phaseHref(key)}
                    scroll={false}
                    aria-current={tahap === key ? "page" : undefined}
                    className={styles.segLink}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </div>

            {visibleRows.length === 0 ? (
              <div className="empty-log">
                <Users size={26} />
                <strong>
                  {studentRows.length === 0
                    ? "Belum ada peserta pada bulan & mata pelajaran ini"
                    : `Belum ada murid yang mengerjakan ${tahap === "awal" ? "Tryout Awal" : "Tryout Akhir"}`}
                </strong>
                <p>
                  {studentRows.length === 0
                    ? "Buat jadwal dan pilih peserta di menu Jadwal Tryout terlebih dahulu."
                    : "Hasil akan muncul otomatis setelah murid mulai atau menyelesaikan tryout."}
                </p>
              </div>
            ) : (
              <div className="table-wrap" role="region" aria-label="Daftar hasil murid" tabIndex={0}>
                <table className={`${styles.resultsTable} responsive-table`}>
                  <thead>
                    <tr>
                      <th scope="col">Murid</th>
                      <th scope="col">Siklus</th>
                      {tahap !== "akhir" && <th scope="col">Tryout Awal</th>}
                      {tahap !== "awal" && <th scope="col">Tryout Akhir</th>}
                      {tahap === "semua" && <th scope="col">Perubahan</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => {
                      const comp = compareCycle(row.awalOutcome?.result, row.akhirOutcome?.result);
                      return (
                        <tr key={row.key}>
                          <th scope="row">
                            <Link href={`/admin/murid?murid=${row.userId}`} className={styles.studentLink}>
                              {row.name}
                            </Link>
                            {row.email && <><br /><small className="muted">{row.email}</small></>}
                          </th>
                          <td data-label="Siklus"><span className={styles.chip}>{row.cycle.name}</span></td>
                          {tahap !== "akhir" && (
                            <td data-label="Tryout Awal">
                              <PhaseResultCell
                                attempt={row.awal}
                                outcome={row.awalOutcome}
                                href={row.awal ? detailHref(row.awal.id) : "#"}
                              />
                            </td>
                          )}
                          {tahap !== "awal" && (
                            <td data-label="Tryout Akhir">
                              <PhaseResultCell
                                attempt={row.akhir}
                                outcome={row.akhirOutcome}
                                href={row.akhir ? detailHref(row.akhir.id) : "#"}
                              />
                            </td>
                          )}
                          {tahap === "semua" && (
                            <td data-label="Perubahan">
                              {comp.change === null ? (
                                <span className="muted">—</span>
                              ) : (
                                <span className={`${styles.chip} ${comp.change >= 0 ? styles.chipGreen : styles.chipRose}`}>
                                  {comp.change > 0 ? "+" : ""}{comp.change} poin
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Group-level analytics tucked cleanly into expandable panels */}
          {(overallAnalysis || awalSummary || akhirSummary || (data.paired && data.awal !== null && data.akhir !== null)) && (
            <section className="stack" aria-label="Analisis kelompok" style={{ gap: 12 }}>
              <div className={styles.headingRow}>
                <div>
                  <h2>Analisis kelompok</h2>
                  <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                    Buka panel di bawah untuk melihat ringkasan deskriptif, pemetaan kompetensi, atau grafik topik kelompok.
                  </p>
                </div>
                {overallAnalysis && (
                  <span className={`${styles.chip} ${styles.chipBlue}`}>
                    Rata-rata {overallAnalysis.average} / 100 · {overallAnalysis.totalAttempts} hasil
                  </span>
                )}
              </div>

              {overallAnalysis && (
                <details className={styles.accordion}>
                  <summary>
                    <span className={styles.accordionSummaryLabel}>
                      <FileText size={16} />
                      Analisis deskriptif kelompok ({tahap === "semua" ? "Keseluruhan" : PHASE_LABELS[tahap]})
                    </span>
                    <ChevronDown size={16} className={styles.accordionChevron} />
                  </summary>
                  <div className={styles.accordionBody}>
                    <DescriptiveCard
                      title={`Analisis deskriptif (${tahap === "semua" ? "Keseluruhan" : PHASE_LABELS[tahap]})`}
                      narrative={overallAnalysis.narrative}
                      durationSeconds={overallAnalysis.averageDurationSeconds}
                      formatStats={overallAnalysis.formatStats}
                    />
                  </div>
                </details>
              )}

              {overallAnalysis && overallAnalysis.competencies.length > 0 && (
                <details className={styles.accordion}>
                  <summary>
                    <span className={styles.accordionSummaryLabel}>
                      <Layers size={16} />
                      Pemetaan &amp; analisis kompetensi kelompok ({overallAnalysis.competencies.length} elemen TKA SMP)
                    </span>
                    <ChevronDown size={16} className={styles.accordionChevron} />
                  </summary>
                  <div className={styles.accordionBody}>
                    <CompetencySection
                      title={`Pemetaan & analisis kompetensi (${tahap === "semua" ? "Keseluruhan" : PHASE_LABELS[tahap]})`}
                      subtitle="Analisis deskriptif capaian tiap sub-elemen kompetensi TKA SMP beserta nomor soal terkait."
                      groups={overallAnalysis.competencies}
                    />
                  </div>
                </details>
              )}

              <details className={styles.accordion}>
                <summary>
                  <span className={styles.accordionSummaryLabel}>
                    <ChartNoAxesCombined size={16} />
                    Capaian per topik &amp; perbandingan kelompok
                  </span>
                  <ChevronDown size={16} className={styles.accordionChevron} />
                </summary>
                <div className={styles.accordionBody}>
                  {tahap === "awal" ? (
                    awalSummary ? (
                      <SinglePhaseChart phase="awal" summary={awalSummary} />
                    ) : (
                      <div className="empty-log">
                        <ChartNoAxesCombined size={26} />
                        <strong>Belum ada hasil Tryout Awal</strong>
                        <p>Ringkasan capaian per topik akan tampil setelah ada murid yang menyelesaikan Tryout Awal.</p>
                      </div>
                    )
                  ) : tahap === "akhir" ? (
                    akhirSummary ? (
                      <SinglePhaseChart phase="akhir" summary={akhirSummary} />
                    ) : (
                      <div className="empty-log">
                        <ChartNoAxesCombined size={26} />
                        <strong>Belum ada hasil Tryout Akhir</strong>
                        <p>Ringkasan capaian per topik akan tampil setelah ada murid yang menyelesaikan Tryout Akhir.</p>
                      </div>
                    )
                  ) : data.paired && data.awal !== null && data.akhir !== null ? (
                    <ProgressCharts key={`${month}:${subject}`} awal={data.awal} akhir={data.akhir} topics={data.topics} />
                  ) : awalSummary || akhirSummary ? (
                    <div className="stack">
                      {awalSummary && (
                        <SinglePhaseChart
                          phase="awal"
                          summary={awalSummary}
                          note="Menampilkan hasil Tryout Awal yang sudah selesai. Grafik perbandingan Awal vs Akhir akan otomatis muncul setelah ada murid menyelesaikan kedua fase."
                        />
                      )}
                      {akhirSummary && (
                        <SinglePhaseChart
                          phase="akhir"
                          summary={akhirSummary}
                          note="Menampilkan hasil Tryout Akhir yang sudah selesai. Grafik perbandingan Awal vs Akhir akan otomatis muncul setelah ada murid menyelesaikan kedua fase."
                        />
                      )}
                    </div>
                  ) : (
                    <div className="empty-log">
                      <ChartNoAxesCombined size={26} />
                      <strong>Belum ada hasil tryout selesai</strong>
                      <p>Grafik capaian per topik akan muncul setelah ada murid yang menyelesaikan Tryout Awal maupun Tryout Akhir.</p>
                    </div>
                  )}
                </div>
              </details>
            </section>
          )}
        </>
      )}
    </main>
  );
}
