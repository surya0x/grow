import Link from 'next/link';
import { CalendarDays, ChartColumn, ChartLine, ChartPie } from 'lucide-react';
import { service } from '@/lib/supabase';
import { score } from '@/lib/results';
import { localWib } from './jadwal/dates';

const DAY = 86_400_000;
const label = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });

async function activity(days: number) {
  const now = new Date();
  const start = Date.parse(`${localWib(now).slice(0, 10)}T00:00:00+07:00`) - (days - 1) * DAY;
  const series: DailyActivity[] = Array.from({ length: days }, (_, i) => ({
    date: label.format(start + i * DAY), count: 0, completed: 0, sum: 0,
  }));
  let manual = 0, expired = 0, running = 0, sum = 0;
  const db = service();
  // Keep only daily totals, including when PostgREST caps a response at 1,000 rows.
  for (let offset = 0; ; ) {
    const { data, error } = await db.from('attempts')
      .select('started_at,finish_reason,correct_count,question_count')
      .gte('started_at', new Date(start).toISOString()).lte('started_at', now.toISOString())
      .order('started_at').order('id').range(offset, offset + 999);
    if (error) throw error;
    for (const row of data) {
      const day = series[Math.floor((Date.parse(row.started_at) - start) / DAY)];
      day.count++;
      if (!row.finish_reason) { running++; continue; }
      if (row.finish_reason === 'manual') manual++;
      else expired++;
      const value = score({ correct: row.correct_count, total: row.question_count });
      sum += value;
      day.sum += value;
      day.completed++;
    }
    if (data.length < 1000) break;
    offset += data.length;
  }
  return { series, manual, expired, running, sum };
}

type DailyActivity = { date: string; count: number; completed: number; sum: number };

function Plot({ series, scores = false }: { series: DailyActivity[]; scores?: boolean }) {
  const values = series.map(d => scores ? (d.completed ? Math.round(d.sum / d.completed) : null) : d.count);
  const max = scores ? 100 : Math.max(4, Math.ceil(Math.max(...values.map(v => v ?? 0)) / 4) * 4);
  const width = 300 / series.length;
  const y = (v: number) => 120 - v * 120 / max;
  return <div className="plot">
    <div className="ticks">{[4,3,2,1,0].map(n => <span key={n}>{max * n / 4}</span>)}</div>
    <svg viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label={series.map((d,i) => `${d.date}: ${values[i] ?? 'belum ada nilai'}`).join('; ')}>
      {values.map((v,i) => {
        if (v === null) return null;
        const x = width * (i + .5), prev = values[i-1];
        return <g key={i}><title>{`${series[i].date}: ${v}`}</title>
          {scores ? <>
            {prev != null && <line x1={x-width} x2={x} y1={y(prev)} y2={y(v)} stroke="currentColor" strokeWidth="2"/>}
            <circle cx={x} cy={y(v)} r="3"/>
          </> : <rect x={x-width*.28} width={width*.56} y={y(v)} height={120-y(v)} rx="2"/>}
        </g>;
      })}
    </svg>
    {values.every(v => v === null) && <span className="no-score">Belum ada nilai</span>}
    <div className="dates">{[0,.33,.67,1].map(t => <span key={t}>{series[Math.round(t*(series.length-1))].date}</span>)}</div>
  </div>;
}

export async function Analytics({ days }: { days: number }) {
  const { series, manual, expired, running, sum } = await activity(days);
  const completed = manual + expired, total = completed + running;
  const ring = total ? `conic-gradient(var(--blue) ${manual/total*100}%, var(--sky) 0 ${completed/total*100}%, var(--pending) 0)` : undefined;
  return <section className="stack">
    <header className="overview-head">
      <h2><CalendarDays size={16}/>Aktivitas <span className="period">{series[0].date} – {series[days-1].date} WIB</span></h2>
      <nav className="switch" aria-label="Periode grafik">{[7,30].map(n => <Link key={n} href={`/admin?hari=${n}`} scroll={false} aria-current={days === n ? 'page' : undefined}>{n} hari</Link>)}</nav>
    </header>
    <div className="plots motion-enter" key={days}>
      <article><h3><ChartColumn/>Percobaan harian</h3><Plot series={series}/>
        <dl><div><dt>Dimulai</dt><dd>{total}</dd></div><div><dt>Selesai</dt><dd>{completed}</dd></div></dl>
      </article>
      <article><h3><ChartLine/>Rata-rata nilai</h3><Plot series={series} scores/>
        <dl><div><dt>Rata-rata periode</dt><dd>{completed ? Math.round(sum/completed) : '—'}</dd></div><div><dt>Nilai maksimum</dt><dd>100</dd></div></dl>
      </article>
      <article><h3><ChartPie/>Status pengerjaan</h3>
        <div className="ring" style={{ background: ring }}><strong>{total}</strong></div>
        <dl><div><dt>Dikumpulkan</dt><dd>{manual}</dd></div><div><dt>Waktu habis</dt><dd>{expired}</dd></div><div><dt>Berlangsung</dt><dd>{running}</dd></div></dl>
      </article>
    </div>
  </section>;
}
