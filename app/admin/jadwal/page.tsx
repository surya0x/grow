import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle, CalendarPlus, CalendarRange, CheckCircle2, Layers, PencilLine, Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { dateLabel } from "@/lib/results";
import { service } from "@/lib/supabase";
import styles from "../admin-tools.module.css";
import { currentMonth, isCycleId, isMonth, localWib, monthLabel } from "./dates";
import { CycleEditor, type PackagePreview, type Participant } from "./editor";
import { loadStudents } from "@/lib/students";
import { tryoutText } from "@/lib/les";
import { createTryoutLink } from "../les/actions";
import { learnerOverviews } from "../les/data";
import { ShareLink } from "../les/forms";
import les from "../les/les.module.css";

const cycleFields = "id,name,report_month,subject,awal_package_id,akhir_package_id,awal_open,awal_close,akhir_open,akhir_close";
const packageFields = "id,title,subject,duration_minutes,published,items";

type Cycle = {
  id: string; name: string; report_month: string; subject: string;
  awal_package_id: string; akhir_package_id: string;
  awal_open: string; awal_close: string; akhir_open: string; akhir_close: string;
};

type PackageRow = {
  id: string; title: string; subject: string; duration_minutes: number; published: boolean;
  items: PackagePreview["slots"];
};

export default async function Jadwal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const id = params.siklus;
  if (id !== undefined && !isCycleId(id)) notFound();

  const db = service();
  const selected = id ? await db.from("cycles").select(cycleFields).eq("id", id).returns<Cycle[]>().maybeSingle() : null;
  if (selected?.error) throw selected.error;
  if (id && !selected?.data) notFound();
  const cycle = selected?.data;
  const month = isMonth(params.bulan) ? params.bulan : cycle?.report_month.slice(0, 7) ?? currentMonth();
  const [listed, published, students, learners] = await Promise.all([
    db.from("cycles").select(`${cycleFields},cycle_members(count)`).eq("report_month", `${month}-01`).order("awal_open").order("id")
      .returns<(Cycle & { cycle_members: { count: number }[] })[]>(),
    db.from("packages").select(packageFields).eq("published", true).order("title").returns<PackageRow[]>(),
    loadStudents(cycle?.id),
    learnerOverviews(),
  ]);
  if (listed.error) throw listed.error;
  if (published.error) throw published.error;

  const byAccount = new Map(learners.map((learner) => [learner.user_id, learner]));
  const members = students.filter((student) => student.selected);
  // Learners without an account can be picked too; saving gives them one.
  const participants: Participant[] = [
    ...students.map((student) => ({ ...student, detail: student.email || byAccount.get(student.id)?.level || "Tautan pribadi" })),
    ...learners.filter(({ user_id, active }) => active && !user_id).map(({ id, name, level }) => ({
      id, name, detail: level || "Murid les", selected: false, awal: null, akhir: null, learner: true,
    })),
  ];

  const locked = students.some((student) => student.awal || student.akhir);
  const rows = published.data;
  if (cycle) {
    const missing = [cycle.awal_package_id, cycle.akhir_package_id].filter((pack) => !rows.some((row) => row.id === pack));
    if (missing.length) {
      const retired = await db.from("packages").select(packageFields).in("id", missing).returns<PackageRow[]>();
      if (retired.error) throw retired.error;
      rows.push(...retired.data);
    }
  }
  const packages = rows.map(({ id, title, subject, duration_minutes, published, items }): PackagePreview => ({
    id, title, subject, minutes: duration_minutes, published,
    slots: items.map(({ number, type, topic }) => ({ number, type, topic })),
  }));
  const initial = {
    name: cycle?.name ?? "",
    month: cycle?.report_month.slice(0, 7) ?? month,
    awalPackage: cycle?.awal_package_id ?? "",
    akhirPackage: cycle?.akhir_package_id ?? "",
    awalOpen: cycle ? localWib(new Date(cycle.awal_open)) : "",
    awalClose: cycle ? localWib(new Date(cycle.awal_close)) : "",
    akhirOpen: cycle ? localWib(new Date(cycle.akhir_open)) : "",
    akhirClose: cycle ? localWib(new Date(cycle.akhir_close)) : "",
  };

  return (
    <main className="shell stack">
      <header className="overview-head">
        <div>
          <h1>Jadwal Tryout</h1>
          <p className="muted">Atur pasangan Tryout Awal dan Akhir, jendela waktu WIB, dan peserta tiap siklus.</p>
        </div>
        <Link href="/admin/paket" className="button secondary">
          <Layers size={15} />
          Kelola paket
        </Link>
      </header>

      <section className="card stack" aria-labelledby="jadwal-list">
        <div className={styles.headingRow}>
          <div className={styles.actions}>
            <h2 id="jadwal-list">Siklus {monthLabel(month)}</h2>
            <span className={styles.chip}>{listed.data.length} siklus</span>
          </div>
          <Link href={`/admin/jadwal?bulan=${month}#editor`} className="button secondary">
            <CalendarPlus size={15} />
            Buat siklus baru
          </Link>
        </div>

        <form action="/admin/jadwal" className={styles.inline}>
          <label className={styles.field}>
            Bulan laporan
            <input name="bulan" type="month" required defaultValue={month} />
          </label>
          <button className="button secondary">Tampilkan</button>
        </form>

        {listed.data.length ? (
          <ul className={styles.scheduleList}>
            {listed.data.map((entry) => (
              <li key={entry.id} data-active={entry.id === id ? "true" : undefined}>
                <div className={styles.headingRow}>
                  <div className="stack" style={{ gap: 4 }}>
                    <h3>{entry.name}</h3>
                    <div className={styles.metaRow}>
                      <span className={`${styles.chip} ${styles.chipBlue}`}>{entry.subject}</span>
                      <span className={styles.chip}><Users size={12} />{entry.cycle_members[0].count} peserta</span>
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <Link
                      href={`/admin/jadwal?bulan=${month}&siklus=${entry.id}#editor`}
                      className="button secondary"
                      aria-label={`Edit jadwal ${entry.name}`}
                      aria-current={entry.id === id ? "true" : undefined}
                    >
                      <PencilLine size={14} />
                      Edit jadwal
                    </Link>
                    <Link
                      href={`/admin/jadwal?bulan=${month}&siklus=${entry.id}#peserta`}
                      className="button secondary"
                    >
                      <Users size={14} />
                      Kelola peserta
                    </Link>
                  </div>
                </div>
                <dl className={styles.columns}>
                  <div>
                    <dt>Tryout Awal</dt>
                    <dd>{dateLabel(entry.awal_open)} – {dateLabel(entry.awal_close)}</dd>
                  </div>
                  <div>
                    <dt>Tryout Akhir</dt>
                    <dd>{dateLabel(entry.akhir_open)} – {dateLabel(entry.akhir_close)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-log">
            <CalendarRange size={28} />
            <strong>Belum ada siklus pada {monthLabel(month)}</strong>
            <p>Buat siklus baru di bawah untuk menjadwalkan Tryout Awal dan Akhir.</p>
          </div>
        )}
      </section>

      {cycle && params.status === "tersimpan" && (
        <p className={styles.alert} id="tersimpan" data-tone="success" role="status" style={{ scrollMarginTop: 80 }}>
          <CheckCircle2 size={16} />
          <span>Jadwal tersimpan untuk {members.length} peserta.{members.length > 0 && " Sekarang kirim tautannya di bawah."}</span>
        </p>
      )}

      {cycle && members.length > 0 && <section className="card stack" id="tautan" aria-labelledby="judul-tautan">
        <h2 id="judul-tautan">Kirim tautan tryout</h2>
        <p className="muted">Tiap murid punya tautan sendiri dan tidak perlu login. Satu tautan dipakai untuk Awal dan Akhir. Nilainya terlihat lewat tautan setelah rekapnya disetujui.</p>
        <ul className={les.rows}>{members.map((student) => {
          const learner = byAccount.get(student.id);
          const progress = student.akhir === "done" ? "Kedua tryout selesai" : student.akhir ? "Sedang mengerjakan Akhir"
            : student.awal === "done" ? "Awal selesai" : student.awal ? "Sedang mengerjakan Awal" : "Belum mulai";
          return <li className={les.row} key={student.id}>
            <div><strong>{student.name}</strong><p className="muted">{progress}{!learner && " · masuk dengan Google"}</p></div>
            {learner?.active
              ? <ShareLink action={createTryoutLink.bind(null, learner.id)} label="Kirim tautan" phone={learner.guardian_phone} message={tryoutText(learner, "{url}")} />
              : !learner && <Link href={`/admin/murid/${student.id}`}>Jadikan murid les</Link>}
          </li>;
        })}</ul>
      </section>}

      <section className="card stack" aria-labelledby="editor">
        <div className={styles.headingRow}>
          <h2 id="editor">{cycle ? `Edit ${cycle.name}` : "Buat siklus baru"}</h2>
          {cycle && (
            <span className={`${styles.chip} ${styles.chipBlue}`}>
              {members.length} peserta terdaftar
            </span>
          )}
        </div>

        <p className="muted">Jadwalkan Tryout Awal sebelum pembelajaran dan Tryout Akhir setelah materi selesai.</p>

        {packages.length < 2 && !cycle && (
          <p className={styles.alert}>
            <AlertCircle size={16} />
            <span>Terbitkan dua paket yang sepadan melalui <Link href="/admin/paket">Kelola paket</Link> sebelum membuat jadwal.</span>
          </p>
        )}

        <CycleEditor
          key={cycle ? `${cycle.id}:${locked}:${students.filter((s) => s.selected).map((s) => s.id).join()}` : month}
          id={cycle?.id ?? null}
          initial={initial}
          locked={locked}
          packages={packages}
          students={participants}
        />
      </section>
    </main>
  );
}
