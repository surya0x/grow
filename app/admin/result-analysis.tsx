import Link from 'next/link';
import {
  AlertTriangle, Award, BarChart3, ChevronRight, Clock3, FileText, Layers, Lightbulb, Sparkles, TrendingDown, Users,
} from 'lucide-react';
import {
  analyzeOutcomes, formatDuration, PHASE_LABELS, type OutcomeSample, type QuestionFormat, type ResultItem,
} from '@/lib/results';
import { loadStudents } from '@/lib/students';
import { service } from '@/lib/supabase';

const pct = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 0 });

type RawAttemptRow = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  phase: 'awal' | 'akhir' | null;
  started_at: string;
  finished_at: string;
  finish_reason: 'manual' | 'expired' | null;
  result: { topic: string; status: ResultItem['status']; type?: QuestionFormat; number?: number }[] | null;
};

async function loadAllFinishedOutcomes(): Promise<OutcomeSample[]> {
  const db = service();
  const all: OutcomeSample[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await db
      .from('attempts')
      .select('id, user_id, title, subject, phase, started_at, finished_at, finish_reason, result')
      .not('finished_at', 'is', null)
      .order('finished_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + 999)
      .returns<RawAttemptRow[]>();
    if (error) throw error;
    for (const row of data) {
      all.push({
        id: row.id,
        user_id: row.user_id,
        title: row.title,
        subject: row.subject,
        phase: row.phase,
        started_at: row.started_at,
        finished_at: row.finished_at,
        finish_reason: row.finish_reason,
        // Strip prompts, keys, and explanations — keep only aggregate fields
        result: (row.result ?? []).map(({ topic, status, type, number }, idx) => ({
          topic,
          status,
          type,
          number: number ?? idx + 1,
        })),
      });
    }
    if (data.length < 1000) break;
    offset += data.length;
  }
  return all;
}

export async function ResultAnalysis() {
  const [outcomes, students] = await Promise.all([
    loadAllFinishedOutcomes(),
    loadStudents(),
  ]);
  const analysis = analyzeOutcomes(outcomes, 'Keseluruhan hasil tryout');
  const studentById = new Map(students.map((s) => [s.id, s]));

  return (
    <section className="stack" aria-labelledby="analisis-hasil">
      <header className="overview-head">
        <h2 id="analisis-hasil">
          <BarChart3 size={16} />
          Analisis hasil tryout <span className="period">Keseluruhan data</span>
        </h2>
        <Link href="/admin/hasil" className="button secondary">
          Buka laporan lengkap
          <ChevronRight size={14} />
        </Link>
      </header>

      {!analysis ? (
        <div className="card empty-log">
          <BarChart3 size={28} />
          <strong>Belum ada hasil tryout untuk dianalisis</strong>
          <p>Ringkasan deskriptif, akurasi per bentuk soal, topik terlemah, dan evaluasi murid akan muncul setelah tryout diselesaikan.</p>
        </div>
      ) : (
        <div className="stack motion-enter">
          {/* Descriptive narrative insight card */}
          <article className="narrative-card" aria-labelledby="ringkasan-deskriptif">
            <div className="analysis-head">
              <h3 id="ringkasan-deskriptif"><FileText size={15} className="tone-blue" />Ringkasan analisis deskriptif</h3>
              {analysis.averageDurationSeconds !== null && (
                <span className="narrative-meta">
                  <Clock3 size={13} />
                  Rata-rata durasi {formatDuration(analysis.averageDurationSeconds)}
                </span>
              )}
            </div>
            <p className="narrative-lead">{analysis.narrative.headline}</p>
            <div className="narrative-cols">
              <div>
                <h4>Temuan utama</h4>
                <ul>
                  {analysis.narrative.findings.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              </div>
              <div>
                <h4><Lightbulb size={14} />Rekomendasi pengajar</h4>
                <ul>
                  {analysis.narrative.recommendations.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              </div>
            </div>
          </article>

          <dl className="analysis-kpis">
            <div>
              <dt>Rata-rata skor</dt>
              <dd>{analysis.average} <small>/ 100</small></dd>
              <span>{analysis.totalAttempts} hasil · {analysis.uniqueStudents} murid</span>
            </div>
            <div>
              <dt>Rentang skor</dt>
              <dd>{analysis.lowest} – {analysis.highest}</dd>
              <span>Terendah hingga tertinggi</span>
            </div>
            <div>
              <dt>Rata-rata Tryout Awal</dt>
              <dd>{analysis.awalAverage === null ? '—' : `${analysis.awalAverage} / 100`}</dd>
              <span>{analysis.awalCount} percobaan selesai</span>
            </div>
            <div>
              <dt>Rata-rata Tryout Akhir</dt>
              <dd>{analysis.akhirAverage === null ? '—' : `${analysis.akhirAverage} / 100`}</dd>
              <span>{analysis.akhirCount} percobaan selesai</span>
            </div>
          </dl>

          {/* Main SMP Elemen -> Sub-elemen & Kompetensi breakdown */}
          {analysis.competencies.length > 0 && (
            <section className="analysis-card" aria-labelledby="dash-domain-breakdown">
              <div className="analysis-head">
                <h3 id="dash-domain-breakdown"><Layers size={15} className="tone-blue" />Pemetaan kompetensi per materi &amp; sub-elemen</h3>
                <span className="period">{analysis.competencies.length} elemen utama</span>
              </div>
              <div className="domain-grid">
                {analysis.competencies.map((d) => {
                  const wrongPct = d.total ? (100 * d.wrong) / d.total : 0;
                  return (
                    <div key={d.domain} className="domain-panel">
                      <div className="domain-panel-head">
                        <div>
                          <strong>{d.domain}</strong>
                          <span>
                            <b className="tone-green">{d.correct} benar</b> · <b className="tone-rose">{d.wrong} salah</b>
                            {d.empty > 0 ? ` · ${d.empty} kosong` : ''} ({d.total} soal)
                          </span>
                        </div>
                        <strong className="domain-pct">{pct.format(d.accuracy / 100)}</strong>
                      </div>
                      <div className="bar-track bar-split">
                        <div className="bar-fill tone-green-bg" style={{ width: `${d.accuracy}%` }} />
                        <div className="bar-fill tone-rose-bg" style={{ width: `${wrongPct}%` }} />
                      </div>
                      <ul className="subtopic-list">
                        {d.subelements.map((sub) => (
                          <li key={sub.subelement} className="subelement-item">
                            <div className="subelement-head">
                              <strong>{sub.subelement}</strong>
                              <small>
                                <b className={sub.correct > 0 ? 'tone-green' : 'tone-rose'}>{sub.correct}/{sub.total}</b> benar · No. {sub.questionNumbers.join(', ')}
                              </small>
                            </div>
                            <p className="subelement-desc">{sub.analysisText}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="analysis-grid">
            <article className="analysis-card">
              <div className="analysis-head">
                <h3><TrendingDown size={15} className="tone-rose" />Sub-materi prioritas remedi</h3>
                <span className="period">Akurasi terendah</span>
              </div>
              {analysis.weakestTopics.length === 0 ? (
                <p className="muted">Semua soal pada data keseluruhan dijawab dengan benar.</p>
              ) : (
                <ul className="topic-bars">
                  {analysis.weakestTopics.map((t) => (
                    <li key={t.topic}>
                      <div className="bar-label">
                        <strong>{t.topic}</strong>
                        <span>{t.review}/{t.total} perlu diulang · <b>{pct.format(t.accuracy / 100)}</b></span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill tone-rose-bg" style={{ width: `${Math.max(4, t.accuracy)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="analysis-card">
              <div className="analysis-head">
                <h3><Award size={15} className="tone-green" />Topik paling dikuasai</h3>
                <span className="period">Akurasi tertinggi</span>
              </div>
              {analysis.strongestTopics.length === 0 ? (
                <p className="muted">Belum ada soal yang terjawab benar.</p>
              ) : (
                <ul className="topic-bars">
                  {analysis.strongestTopics.map((t) => (
                    <li key={t.topic}>
                      <div className="bar-label">
                        <strong>{t.topic}</strong>
                        <span>{t.correct}/{t.total} benar · <b>{pct.format(t.accuracy / 100)}</b></span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill tone-green-bg" style={{ width: `${t.accuracy}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>

          <div className="analysis-grid">
            <article className="analysis-card">
              <div className="analysis-head">
                <h3><Layers size={15} className="tone-blue" />Akurasi per bentuk soal</h3>
                <span className="period">Keseluruhan jawaban</span>
              </div>
              {analysis.formatStats.length === 0 ? (
                <p className="muted">Data bentuk soal belum tersedia.</p>
              ) : (
                <ul className="topic-bars">
                  {analysis.formatStats.map((f) => {
                    const wrongPct = f.total ? (100 * f.wrong) / f.total : 0;
                    return (
                      <li key={f.type}>
                        <div className="bar-label">
                          <strong>{f.label}</strong>
                          <span>
                            <b className="tone-green">{f.correct} benar</b> · <b className="tone-rose">{f.wrong} salah</b>
                            {f.empty > 0 && ` · ${f.empty} kosong`} ({pct.format(f.accuracy / 100)})
                          </span>
                        </div>
                        <div className="bar-track bar-split">
                          <div className="bar-fill tone-green-bg" style={{ width: `${f.accuracy}%` }} />
                          <div className="bar-fill tone-rose-bg" style={{ width: `${wrongPct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>

            <article className="analysis-card">
              <div className="analysis-head">
                <h3><Sparkles size={15} className="tone-blue" />Distribusi nilai murid</h3>
                <span className="period">{analysis.totalAttempts} hasil sah</span>
              </div>
              <ul className="topic-bars">
                {analysis.buckets.map((bucket) => (
                  <li key={bucket.key}>
                    <div className="bar-label">
                      <strong>{bucket.label} <small className="period">({bucket.range})</small></strong>
                      <span><b>{bucket.count}</b> hasil ({pct.format(bucket.share / 100)})</span>
                    </div>
                    <div className="bar-track">
                      <div
                        className={`bar-fill bucket-${bucket.key}`}
                        style={{ width: bucket.count ? `${Math.max(4, bucket.share)}%` : '0%' }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <article className="analysis-card">
            <div className="analysis-head">
              <h3><Users size={15} className="tone-blue" />Evaluasi murid terbaru</h3>
              <span className="period">Urut skor terendah</span>
            </div>
            <ul className="attention-list">
              {analysis.needsAttention.map((item) => {
                const student = studentById.get(item.user_id);
                const low = item.score < 60;
                return (
                  <li key={item.id}>
                    <Link href={`/admin/hasil?mapel=${encodeURIComponent(item.subject)}&hasil=${item.id}`}>
                      <div>
                        <strong>{student?.name ?? 'Murid'}</strong>
                        <span>
                          {item.phase ? PHASE_LABELS[item.phase] : item.subject} · {item.weakCount} topik perlu diulang
                        </span>
                      </div>
                      <span className={`score-pill ${low ? 'is-low' : 'is-ok'}`}>
                        {low && <AlertTriangle size={12} />}
                        {item.score} / 100
                      </span>
                      <ChevronRight size={15} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </article>
        </div>
      )}
    </section>
  );
}
