import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { dateLabel, score } from "@/lib/results";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import { CalendarPlus, ChartNoAxesCombined, ChevronRight, History, Layers, ListChecks, Users } from "lucide-react";
import { Analytics } from "./analytics";

const PAGE_SIZE = 20;

type AttemptEntry = {
  id: string;
  title: string;
  subject: string;
  started_at: string;
  finished_at: string | null;
  finish_reason: "manual" | "expired" | null;
  correct_count: number | null;
  phase: "awal" | "akhir" | null;
  question_count: number;
};

function SectionSkeleton({ height = 220 }: { height?: number }) {
  return <div className="skeleton-card" style={{ minHeight: height }} aria-hidden="true" />;
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ halaman?: string; hari?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const days = params.hari === "30" ? 30 : 7;
  const page = Number(params.halaman ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100_000_000) notFound();
  const from = (page - 1) * PAGE_SIZE;
  const db = service();

  // loadStudents() finalizes expired attempts before reading recent rows.
  const [students, published] = await Promise.all([
    loadStudents(),
    db.from("packages").select("id", { count: "exact", head: true }).eq("published", true),
  ]);
  const recent = await db.from("attempts")
    .select("id, title, subject, started_at, finished_at, finish_reason, correct_count, phase, question_count", { count: "exact" })
    .order("started_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
    .returns<AttemptEntry[]>();
  if (recent.error?.code === "PGRST103") notFound();
  if (recent.error) throw recent.error;
  if (published.error) throw published.error;

  return (
    <main className="shell stack">
      <header className="overview-head">
        <h1>Ringkasan tryout</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/admin/hasil" className="button secondary"><ChartNoAxesCombined size={16}/>Hasil &amp; analisis</Link>
          <Link href="/admin/jadwal" className="button"><CalendarPlus size={16}/>Atur jadwal</Link>
        </div>
      </header>
      <dl className="totals">
        <div><dt><Users/>Murid terverifikasi</dt><dd>{students.length}</dd></div>
        <div><dt><Layers/>Paket terbit</dt><dd>{published.count}</dd></div>
        <div><dt><ListChecks/>Semua percobaan</dt><dd>{recent.count}</dd></div>
      </dl>
      <Suspense fallback={<SectionSkeleton height={290} />}>
        <Analytics days={days}/>
      </Suspense>
      <section className="card stack" aria-labelledby="percobaan">
        <h2 id="percobaan"><History size={17}/>Percobaan terbaru</h2>
        {recent.data.length === 0 ? <div className="empty-log">
          <ListChecks size={28}/>
          <strong>Belum ada percobaan</strong>
          <p>Aktivitas muncul saat murid mulai mengerjakan tryout.</p>
          <Link href="/admin/jadwal">Lihat jadwal tryout</Link>
        </div> : (
          <div className="table-wrap">
            <table className="responsive-table">
              <thead><tr><th scope="col">Mulai</th><th scope="col">Selesai</th><th scope="col">Mata pelajaran</th><th scope="col">Paket</th><th scope="col">Tahap</th><th scope="col">Status</th><th scope="col">Skor latihan</th></tr></thead>
              <tbody>
                {recent.data.map((attempt) => (
                  <tr key={attempt.id}>
                    <td data-label="Mulai">{dateLabel(attempt.started_at)}</td>
                    <td data-label="Selesai">{attempt.finished_at ? dateLabel(attempt.finished_at) : "—"}</td>
                    <td data-label="Mata pelajaran">{attempt.subject}</td>
                    <td data-label="Paket">{attempt.title}</td>
                    <td data-label="Tahap">{attempt.phase === "awal" ? "Awal" : attempt.phase === "akhir" ? "Akhir" : "—"}</td>
                    <td data-label="Status">{attempt.finish_reason === "expired" ? "Waktu habis" : attempt.finished_at ? "Dikumpulkan" : "Berlangsung"}</td>
                    <td data-label="Skor latihan">
                      {attempt.correct_count === null ? "—" : (
                        <Link className="table-score-link" href={`/admin/hasil?mapel=${encodeURIComponent(attempt.subject)}&hasil=${attempt.id}`}>
                          {score({ correct: attempt.correct_count, total: attempt.question_count })} / 100
                          <ChevronRight size={13} />
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(page > 1 || from + PAGE_SIZE < (recent.count ?? 0)) && (
          <nav className="grid" aria-label="Halaman percobaan">
            {page > 1 && <Link href={`/admin?hari=${days}&halaman=${page - 1}#percobaan`}>Sebelumnya</Link>}
            <span>Halaman {page}</span>
            {from + PAGE_SIZE < (recent.count ?? 0) && <Link href={`/admin?hari=${days}&halaman=${page + 1}#percobaan`}>Berikutnya</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
