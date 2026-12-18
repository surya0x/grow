import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, FileText, Layers } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { service } from "@/lib/supabase";
import styles from "../admin-tools.module.css";
import { PackageStudio } from "./package-studio";
import type { PackageBlueprint, QuestionType } from "./spreadsheet";

const template = JSON.stringify({
  id: "matematika-smp-03",
  title: "Matematika — Paket 03",
  subject: "Matematika",
  duration_minutes: 75,
  items: [{
    number: 1,
    type: "single",
    topic: "Pecahan dan persentase",
    stimulus: "Teks atau tabel pendukung bila diperlukan.",
    prompt: "Teks pertanyaan asli.",
    options: ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
    key: [0],
    explanation: "Jelaskan langkah menuju jawaban yang benar.",
  }],
}, null, 2);

type Published = {
  id: string;
  title: string;
  subject: string;
  duration_minutes: number;
  question_count: number;
  items: { number: number; type: QuestionType; topic: string }[];
};

export default async function Paket({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { terbit } = await searchParams;
  const { data, error } = await service()
    .from("packages")
    .select("id,title,subject,duration_minutes,question_count,items")
    .eq("published", true)
    .order("subject")
    .order("title")
    .returns<Published[]>();
  if (error) throw error;
  const published = data.find((row) => row.id === terbit);

  // Pass only safe blueprint metadata (number, type, topic) — never answer keys or explanations
  const blueprints: PackageBlueprint[] = data.map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject,
    duration_minutes: row.duration_minutes,
    slots: row.items.map(({ number, type, topic }) => ({ number, type, topic })),
  }));

  return (
    <main className="shell stack">
      <header className="overview-head">
        <div>
          <h1>Paket soal</h1>
          <p className="muted">
            Buat paket baru lewat Excel/CSV, Form Visual, atau JSON. Paket baru langsung terbit dan dapat dipilih saat mengatur jadwal.
          </p>
        </div>
        <Link href="/admin/jadwal" className="button secondary">
          <ArrowLeft size={15} />
          Jadwal tryout
        </Link>
      </header>

      {published && (
        <p className={styles.alert} data-tone="success" role="status">
          <CheckCircle2 size={16} />
          <span><strong>{published.title}</strong> berhasil diterbitkan dan siap dipilih di Jadwal Tryout.</span>
        </p>
      )}

      <section className="card stack" aria-labelledby="import-package">
        <h2 id="import-package">Tambah paket baru</h2>
        <PackageStudio key={published?.id ?? "studio"} blueprints={blueprints} jsonTemplate={template} clearDraft={Boolean(published)} />
      </section>

      <section className="card stack" aria-labelledby="published-packages">
        <div className={styles.headingRow}>
          <h2 id="published-packages">Paket terbit</h2>
          <span className={styles.chip}>{data.length} paket aktif</span>
        </div>
        {!data.length ? (
          <div className="empty-log">
            <Layers size={28} />
            <strong>Belum ada paket terbit</strong>
            <p>Buat paket soal pertama di atas agar dapat dipasangkan pada Jadwal Tryout.</p>
          </div>
        ) : (
          <div className="table-wrap" role="region" aria-label="Daftar paket terbit" tabIndex={0}>
            <table className={`${styles.resultsTable} responsive-table`}>
              <thead>
                <tr>
                  <th scope="col">Paket</th>
                  <th scope="col">Mata pelajaran</th>
                  <th scope="col">Soal</th>
                  <th scope="col">Durasi</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      <div>{row.title}</div>
                      <code className={styles.monoId}>{row.id}</code>
                    </th>
                    <td data-label="Mata pelajaran">
                      <span className={`${styles.chip} ${styles.chipBlue}`}>{row.subject}</span>
                    </td>
                    <td data-label="Soal">
                      <span className={styles.metaRow}><FileText size={14} />{row.question_count} soal</span>
                    </td>
                    <td data-label="Durasi">
                      <span className={styles.metaRow}><Clock3 size={14} />{row.duration_minutes} menit</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
