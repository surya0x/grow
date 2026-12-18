import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { dateLabel, score } from "@/lib/results";
import { service } from "@/lib/supabase";
import { CalendarPlus, ChevronRight, History, Layers, ListChecks, Users } from "lucide-react";
import { Analytics } from "./analytics";
import { ResultAnalysis } from "./result-analysis";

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

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ halaman?: string; hari?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const days = params.hari === "30" ? 30 : 7;
  const page = Number(params.halaman ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100_000_000) notFound();
  const from = (page - 1) * PAGE_SIZE;
  const db = service();
  const expiry = await db.rpc("finish_expired");
  if (expiry.error) throw expiry.error;

  const [recent, published, students] = await Promise.all([
    db.from("attempts")
      .select("id, title, subject, started_at, finished_at, finish_reason, correct_count, phase, question_count", { count: "exact" })
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .returns<AttemptEntry[]>(),
    db.from("packages").select("id", { count: "exact", head: true }).eq("published", true),
    db.rpc("count_grow_students"),
  ]);
  if (recent.error?.code === "PGRST103") notFound();
  if (recent.error) throw recent.error;
  if (published.error) throw published.error;
  if (students.error) throw students.error;

  return (
    <main className="shell stack">
      <header className="overview-head">
        <h1>Ringkasan tryout</h1>
        <Link href="/admin/jadwal" className="button"><CalendarPlus size={16}/>Atur jadwal</Link>
      </header>
      <dl className="totals">
        <div><dt><Users/>Murid terverifikasi</dt><dd>{students.data}</dd></div>
        <div><dt><Layers/>Paket terbit</dt><dd>{published.count}</dd></div>
        <div><dt><ListChecks/>Semua percobaan</dt><dd>{recent.count}</dd></div>
      </dl>
      <Analytics days={days}/>
      <ResultAnalysis />
      <section className="card stack" aria-labelledby="percobaan">
        <h2 id="percobaan"><History size={17}/>Percobaan terbaru</h2>
        {recent.data.length === 0 ? <div className="empty-log">
          <ListChecks size={28}/>
          <strong>Belum ada percobaan</strong>
          <p>Aktivitas muncul saat murid mulai mengerjakan tryout.</p>
          <Link href="/admin/jadwal">Lihat jadwal tryout</Link>
        </div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Mulai</th><th scope="col">Selesai</th><th scope="col">Mata pelajaran</th><th scope="col">Paket</th><th scope="col">Tahap</th><th scope="col">Status</th><th scope="col">Skor latihan</th></tr></thead>
              <tbody>
                {recent.data.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>{dateLabel(attempt.started_at)}</td>
                    <td>{attempt.finished_at ? dateLabel(attempt.finished_at) : "—"}</td>
                    <td>{attempt.subject}</td>
                    <td>{attempt.title}</td>
                    <td>{attempt.phase === "awal" ? "Awal" : attempt.phase === "akhir" ? "Akhir" : "—"}</td>
                    <td>{attempt.finish_reason === "expired" ? "Waktu habis" : attempt.finished_at ? "Dikumpulkan" : "Berlangsung"}</td>
                    <td>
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
