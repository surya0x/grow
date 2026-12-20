import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle, Archive, ArchiveRestore, ArrowLeft, CheckCircle2, Clock3, Eye, FileText, Layers, PencilLine, Plus,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { service } from "@/lib/supabase";
import styles from "../admin-tools.module.css";
import { togglePackagePublished } from "./actions";
import { PackageEditor } from "./package-editor";
import { PackageStudio } from "./package-studio";
import { DeletePackageButton, PackageViewer, type FullPackage } from "./package-viewer";
import type { PackageBlueprint } from "./spreadsheet";

const template = JSON.stringify({
  id: "matematika-smp-05",
  title: "Matematika — Paket 05",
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

type CycleRef = { awal_package_id: string; akhir_package_id: string };
type AttemptRef = { package_id: string };

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "ID paket tidak valid.",
  toggle: "Status paket tidak dapat diubah. Coba lagi.",
  dipakai: "Paket sudah dipakai di jadwal atau percobaan murid sehingga tidak bisa dihapus permanen. Gunakan tombol Arsipkan.",
  hapus: "Paket tidak dapat dihapus. Coba lagi.",
};

export default async function Paket({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const lihatId = typeof params.lihat === "string" ? params.lihat : null;
  const editId = typeof params.edit === "string" ? params.edit : null;
  const soalParam = typeof params.soal === "string" ? Number(params.soal) : 1;
  const initialQuestion = Number.isInteger(soalParam) && soalParam >= 1 ? soalParam : 1;
  const terbit = typeof params.terbit === "string" ? params.terbit : null;
  const aktif = typeof params.aktif === "string" ? params.aktif : null;
  const arsip = typeof params.arsip === "string" ? params.arsip : null;
  const hapus = typeof params.hapus === "string" ? params.hapus : null;
  const galat = typeof params.galat === "string" ? params.galat : null;
  const simpan = params.simpan === "1";

  const db = service();
  const [packagesRes, cyclesRes, attemptsRes] = await Promise.all([
    db.from("packages")
      .select("id,title,subject,duration_minutes,question_count,published,items")
      .order("published", { ascending: false })
      .order("subject")
      .order("title")
      .returns<FullPackage[]>(),
    db.from("cycles").select("awal_package_id,akhir_package_id").returns<CycleRef[]>(),
    db.from("attempts").select("package_id").returns<AttemptRef[]>(),
  ]);
  if (packagesRes.error) throw packagesRes.error;
  if (cyclesRes.error) throw cyclesRes.error;
  if (attemptsRes.error) throw attemptsRes.error;

  const allPackages = packagesRes.data;
  const usageByPackage = new Map<string, { cycles: number; attempts: number }>();
  const ensureUsage = (id: string) => {
    let entry = usageByPackage.get(id);
    if (!entry) {
      entry = { cycles: 0, attempts: 0 };
      usageByPackage.set(id, entry);
    }
    return entry;
  };
  for (const c of cyclesRes.data) {
    ensureUsage(c.awal_package_id).cycles++;
    ensureUsage(c.akhir_package_id).cycles++;
  }
  for (const a of attemptsRes.data) {
    ensureUsage(a.package_id).attempts++;
  }

  // 1) Inspect package contents (?lihat=<id>)
  if (lihatId) {
    const selected = allPackages.find((row) => row.id === lihatId);
    if (!selected) notFound();
    const usage = usageByPackage.get(selected.id) ?? { cycles: 0, attempts: 0 };
    return (
      <main className="shell stack">
        <header className="overview-head">
          <div>
            <h1>{selected.title}</h1>
            <p className="muted">
              Pratinjau isi paket ({selected.question_count} soal · {selected.duration_minutes} menit) beserta kunci jawaban, pembahasan, dan pemetaan TKA SMP.
            </p>
          </div>
          <Link href="/admin/paket" className="button secondary">
            <ArrowLeft size={15} />
            Kembali ke paket soal
          </Link>
        </header>

        {simpan && (
          <p className={styles.alert} data-tone="success" role="status">
            <CheckCircle2 size={16} />
            <span>Perubahan pada <strong>{selected.title}</strong> berhasil disimpan.</span>
          </p>
        )}

        <PackageViewer pkg={selected} usageCount={usage} />
      </main>
    );
  }

  // 2) Edit package (?edit=<id>)
  if (editId) {
    const selected = allPackages.find((row) => row.id === editId);
    if (!selected) notFound();
    const usage = usageByPackage.get(selected.id) ?? { cycles: 0, attempts: 0 };
    return (
      <main className="shell stack">
        <header className="overview-head">
          <div>
            <h1>Edit paket: {selected.title}</h1>
            <p className="muted">
              Ubah judul, durasi, teks soal, opsi, kunci jawaban, maupun pembahasan lewat Form Visual atau JSON.
            </p>
          </div>
          <div className={styles.actions}>
            <Link href={`/admin/paket?lihat=${encodeURIComponent(selected.id)}`} className="button secondary">
              <Eye size={15} />
              Lihat soal
            </Link>
            <Link href="/admin/paket" className="button secondary">
              <ArrowLeft size={15} />
              Kembali ke paket soal
            </Link>
          </div>
        </header>

        <section className="card stack" aria-label="Editor paket soal">
          <PackageEditor key={`${selected.id}-${initialQuestion}`} pkg={selected} usageCount={usage} initialQuestion={initialQuestion} />
        </section>
      </main>
    );
  }

  // 3) Default: List packages (with CRUD actions) + Create Studio
  const publishedList = allPackages.filter((row) => row.published);
  const published = allPackages.find((row) => row.id === terbit);
  const activated = allPackages.find((row) => row.id === aktif);
  const archived = allPackages.find((row) => row.id === arsip);

  // Blueprints for the Create Studio only need safe slot metadata (no keys/explanations)
  const blueprints: PackageBlueprint[] = publishedList.map((row) => ({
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
            Kelola seluruh paket tryout (lihat isi 30 soal, edit, arsipkan/hapus) atau buat paket baru lewat Excel/CSV, Form Visual, atau JSON.
          </p>
        </div>
        <div className={styles.actions}>
          <a href="#tambah-paket" className="button">
            <Plus size={15} />
            Tambah paket
          </a>
          <Link href="/admin/jadwal" className="button secondary">
            <ArrowLeft size={15} />
            Jadwal tryout
          </Link>
        </div>
      </header>

      {published && (
        <p className={styles.alert} data-tone="success" role="status">
          <CheckCircle2 size={16} />
          <span><strong>{published.title}</strong> berhasil diterbitkan dan siap dipilih di Jadwal Tryout.</span>
        </p>
      )}
      {activated && (
        <p className={styles.alert} data-tone="success" role="status">
          <CheckCircle2 size={16} />
          <span><strong>{activated.title}</strong> diaktifkan kembali dan dapat dipilih di Jadwal Tryout.</span>
        </p>
      )}
      {archived && (
        <p className={styles.alert} role="status">
          <Archive size={16} />
          <span><strong>{archived.title}</strong> diarsipkan. Jadwal &amp; hasil yang sudah ada tetap aman, dan paket disembunyikan dari pilihan jadwal baru.</span>
        </p>
      )}
      {hapus && (
        <p className={styles.alert} data-tone="success" role="status">
          <CheckCircle2 size={16} />
          <span>Paket <code>{hapus}</code> berhasil dihapus permanen.</span>
        </p>
      )}
      {galat && ERROR_MESSAGES[galat] && (
        <p className={styles.alert} data-tone="error" role="alert">
          <AlertCircle size={16} />
          <span>{ERROR_MESSAGES[galat]}</span>
        </p>
      )}

      <section className="card stack" aria-labelledby="published-packages">
        <div className={styles.headingRow}>
          <h2 id="published-packages">Daftar paket soal</h2>
          <div className={styles.actions}>
            <span className={`${styles.chip} ${styles.chipGreen}`}>{publishedList.length} aktif</span>
            {allPackages.length > publishedList.length && (
              <span className={`${styles.chip} ${styles.chipAmber}`}>
                {allPackages.length - publishedList.length} diarsipkan
              </span>
            )}
          </div>
        </div>

        {!allPackages.length ? (
          <div className="empty-log">
            <Layers size={28} />
            <strong>Belum ada paket soal</strong>
            <p>Buat paket soal pertama di bawah agar dapat dipasangkan pada Jadwal Tryout.</p>
          </div>
        ) : (
          <div className="table-wrap" role="region" aria-label="Daftar paket soal" tabIndex={0}>
            <table className={`${styles.resultsTable} responsive-table`}>
              <thead>
                <tr>
                  <th scope="col">Paket</th>
                  <th scope="col">Mapel &amp; Status</th>
                  <th scope="col">Info</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {allPackages.map((row) => {
                  const usage = usageByPackage.get(row.id) ?? { cycles: 0, attempts: 0 };
                  const canDelete = usage.cycles === 0 && usage.attempts === 0;
                  return (
                    <tr key={row.id}>
                      <th scope="row">
                        <Link href={`/admin/paket?lihat=${encodeURIComponent(row.id)}`} className={styles.studentLink}>
                          {row.title}
                        </Link>
                        <div><code className={styles.monoId}>{row.id}</code></div>
                      </th>
                      <td data-label="Mapel & Status">
                        <div className={styles.actions}>
                          <span className={`${styles.chip} ${styles.chipBlue}`}>{row.subject}</span>
                          <span className={`${styles.chip} ${row.published ? styles.chipGreen : styles.chipAmber}`}>
                            {row.published ? "Aktif" : "Diarsipkan"}
                          </span>
                        </div>
                      </td>
                      <td data-label="Info">
                        <div className={styles.metaRow}>
                          <span><FileText size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{row.question_count} soal</span>
                          <span><Clock3 size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{row.duration_minutes} menit</span>
                        </div>
                        {(usage.cycles > 0 || usage.attempts > 0) && (
                          <small className="muted" style={{ display: "block", marginTop: 3 }}>
                            Dipakai {usage.cycles} jadwal · {usage.attempts} percobaan
                          </small>
                        )}
                      </td>
                      <td data-label="Aksi">
                        <div className={styles.actions}>
                          <Link href={`/admin/paket?lihat=${encodeURIComponent(row.id)}`} className="button secondary">
                            <Eye size={14} />
                            Lihat
                          </Link>
                          <Link href={`/admin/paket?edit=${encodeURIComponent(row.id)}`} className="button secondary">
                            <PencilLine size={14} />
                            Edit
                          </Link>
                          <form action={togglePackagePublished} style={{ display: "inline-flex" }}>
                            <input type="hidden" name="id" value={row.id} />
                            <input type="hidden" name="published" value={row.published ? "false" : "true"} />
                            <button type="submit" className="button secondary">
                              {row.published ? <Archive size={14} /> : <ArchiveRestore size={14} />}
                              {row.published ? "Arsipkan" : "Aktifkan"}
                            </button>
                          </form>
                          <DeletePackageButton id={row.id} title={row.title} canDelete={canDelete} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="tambah-paket" className="card stack" aria-labelledby="import-package" style={{ scrollMarginTop: 84 }}>
        <h2 id="import-package">Tambah paket baru</h2>
        <PackageStudio key={published?.id ?? "studio"} blueprints={blueprints} jsonTemplate={template} clearDraft={Boolean(published)} />
      </section>
    </main>
  );
}
