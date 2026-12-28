import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarPlus, FileCheck2, Link2, Link2Off, MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ATTENDANCE, rupiah, shortDay, similarName, tryoutText, whatsappUrl } from "@/lib/les";
import { loadStudents, type Student } from "@/lib/students";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { isCycleId as isId } from "../../jadwal/dates";
import { createTryoutLink, linkAccount, revokeTryoutLinks } from "../../les/actions";
import { invoiceFields, learnerOverviews, lessonFields, type InvoiceRow, type LearnerOverview, type LessonRow } from "../../les/data";
import { ConfirmButton, ShareLink } from "../../les/forms";
import styles from "../../les/les.module.css";
import { LessonLink } from "../../les/lesson-row";
import directory from "../directory.module.css";
import { LearnerForm, type LearnerValues } from "../learner-form";
import { pageNumber } from "../pagination";
import { TryoutHistory } from "../tryout-history";
import { recapStatus, type RecapState } from "./recap-status";

export const metadata: Metadata = { title: "Profil murid" };

function SameChild({ pairs }: { pairs: { learner: string; account: string; label: string }[] }) {
  if (!pairs.length) return null;
  return <section className="card stack">
    <h2>Mungkin anak yang sama</h2>
    <p className="muted">Pastikan dulu orangnya. Setelah dihubungkan, nilai tryout akun ini masuk ke draf rekap orang tua.</p>
    <ul className={styles.rows}>{pairs.map(({ learner, account, label }) => <li className={styles.row} key={learner + account}>
      <strong>{label}</strong>
      <ConfirmButton action={linkAccount.bind(null, learner, account)} question={`Hubungkan dengan ${label}?`}><Link2 size={15} />Hubungkan</ConfirmButton>
    </li>)}</ul>
  </section>;
}

function Head({ name, detail, children }: { name: string; detail: string; children?: React.ReactNode }) {
  return <header className="overview-head">
    <div><h1>{name}</h1><p className="muted">{detail}</p></div>
    <div className={tools.actions}>
      {children}
      <Link className="button secondary" href="/admin/murid"><ArrowLeft size={16} />Semua murid</Link>
    </div>
  </header>;
}

const LESSONS_SHOWN = 5;

/** `lessons` are this learner's, newest first, each with what was noted about them. */
function LessonHistory({ learner, lessons }: { learner: string; lessons: LessonRow[] }) {
  if (!lessons.length) return <p className="muted">Belum ada kelas.</p>;
  const list = (rows: LessonRow[]) => <ul className={styles.rows}>{rows.map((lesson) => {
    const entry = lesson.lesson_learners.find((row) => row.learner.id === learner)!;
    return <li key={lesson.id} className="stack" style={{ gap: 6 }}>
      <LessonLink lesson={lesson} showDay />
      {entry.attendance && <p className="muted">{ATTENDANCE[entry.attendance]}{lesson.topic && ` · ${lesson.topic}`}</p>}
    </li>;
  })}</ul>;
  const older = lessons.slice(LESSONS_SHOWN);
  return <>
    {list(lessons.slice(0, LESSONS_SHOWN))}
    {older.length > 0 && <details className={styles.more}><summary>{older.length} kelas lainnya</summary>{list(older)}</details>}
  </>;
}

function AccountOnly({ account, learners, page }: { account: Student; learners: LearnerOverview[]; page: number }) {
  return <main className={`shell stack ${directory.directory}`}>
    <Head name={account.name} detail={account.email || "Tautan pribadi"} />
    <SameChild pairs={learners.filter((learner) => !learner.user_id && similarName(learner.name, account.name))
      .map((learner) => ({ learner: learner.id, account: account.id, label: [learner.name, learner.level || "murid les"].join(" · ") }))} />
    <TryoutHistory userId={account.id} page={page} path={`/admin/murid/${account.id}`} />
    <section className="card stack"><h2>Jadikan murid les</h2><LearnerForm account={account} /></section>
  </main>;
}

/** The address takes a learner or a tryout account; a linked account leads to its learner. */
export default async function ProfilMurid({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const page = pageNumber((await searchParams).riwayat);
  const [learners, accounts] = await Promise.all([learnerOverviews(), loadStudents()]);
  const overview = learners.find((learner) => learner.id === id);
  if (!overview) {
    const owner = learners.find(({ user_id }) => user_id === id);
    if (owner) redirect(`/admin/murid/${owner.id}`);
    const account = accounts.find((student) => student.id === id);
    if (!account) notFound();
    return <AccountOnly account={account} learners={learners} page={page} />;
  }

  const db = service();
  const now = new Date().toISOString();
  const attended = () => db.from("lesson_learners").select("lesson:lessons!inner(id,starts_at,status)").eq("learner_id", id);
  const [learner, next, past, invoices, recap, link] = await Promise.all([
    db.from("learners").select("*").eq("id", id).returns<LearnerValues[]>().single(),
    attended().eq("lesson.status", "scheduled").gt("lesson.starts_at", now)
      .order("lesson(starts_at)").limit(3).returns<{ lesson: { id: string } }[]>(),
    attended().lte("lesson.starts_at", now)
      .order("lesson(starts_at)", { ascending: false }).limit(30).returns<{ lesson: { id: string } }[]>(),
    db.from("invoices").select(invoiceFields).eq("learner_id", id).order("issued_on", { ascending: false }).limit(12).returns<InvoiceRow[]>(),
    db.rpc("recap_state", { p_learner: id }),
    db.rpc("student_link_expiry", { p_learner: id }),
  ]);
  for (const { error } of [learner, next, past, invoices, recap, link]) if (error) throw error;
  const lessons = await db.from("lessons").select(lessonFields).in("id", [...next.data!, ...past.data!].map(({ lesson }) => lesson.id))
    .order("starts_at", { ascending: false }).returns<LessonRow[]>();
  if (lessons.error) throw lessons.error;
  const upcoming = lessons.data.filter(({ starts_at }) => Date.parse(starts_at) > Date.parse(now)).reverse();
  const values = learner.data!;
  const { used, sessions, term_number } = overview;
  const linked = new Set(learners.map(({ user_id }) => user_id));
  const free = accounts.filter((account) => !linked.has(account.id));
  const own = accounts.find((account) => account.id === values.user_id);
  const status = recapStatus(recap.data as RecapState);

  return <main className={`shell stack ${directory.directory}`}>
    <Head name={values.name} detail={[values.level, own?.email].filter(Boolean).join(" · ") || "Murid les"}>
      {values.active && <Link className="button" href={`/admin/les/kelas/baru?murid=${id}`}><CalendarPlus size={16} />Jadwalkan kelas</Link>}
      {values.guardian_phone && <a className="button secondary" target="_blank" rel="noreferrer" href={whatsappUrl(values.guardian_phone, "")}>
        <MessageCircle size={16} />{values.guardian_name || "Orang tua"}
      </a>}
    </Head>
    {!values.user_id && <SameChild pairs={free.filter((account) => similarName(account.name, values.name))
      .map((account) => ({ learner: id, account: account.id, label: `${account.name} · ${account.email}` }))} />}
    <div className={styles.split}>
      <div className="stack">
        {sessions !== null && <section className="card stack">
          <div className={tools.headingRow}><h2>Paket ke-{term_number}</h2><strong>{used} dari {sessions} pertemuan terpakai</strong></div>
          <div className={styles.quota} role="progressbar" aria-label="Pertemuan terpakai" aria-valuemin={0} aria-valuemax={sessions} aria-valuenow={used}>
            <span style={{ width: `${100 * used / sessions}%` }} />
          </div>
        </section>}
        <section className="card stack">
          <h2>Kelas berikutnya</h2>
          {upcoming.length ? <ul className={styles.rows}>{upcoming.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} showDay /></li>)}</ul>
            : <p className="muted">Belum ada kelas terjadwal.</p>}
        </section>
        <section className="card stack">
          <h2>Riwayat kelas</h2>
          <LessonHistory learner={id} lessons={lessons.data.slice(upcoming.length)} />
        </section>
      </div>
      <div className="stack">
        <section className="card stack">
          <h2>Rekap untuk orang tua</h2>
          <p><span className={`${tools.chip} ${status.pending ? tools.chipAmber : tools.chipGreen}`}>{status.label}</span></p>
          <p className="muted">{status.detail}</p>
          <Link className={`button ${status.pending ? "" : "secondary"}`} style={{ justifySelf: "start" }} href={`/admin/murid/${id}/rekap`}>
            <FileCheck2 size={16} />{status.pending ? "Periksa rekap" : "Buka rekap"}
          </Link>
        </section>
        {values.active && <section className="card stack">
          <h2>Tautan tryout murid</h2>
          <ShareLink action={createTryoutLink.bind(null, id)} live={Boolean(link.data)} phone={values.guardian_phone} message={tryoutText(values, "{url}")}
            note={link.data
              ? `Ada tautan aktif sampai ${shortDay(link.data as string)}. Mengirim lagi tidak mematikan yang lama.`
              : "Murid mengerjakan tryout tanpa login. Nilainya baru terlihat lewat tautan ini setelah rekapnya disetujui."} />
          {link.data && <ConfirmButton action={revokeTryoutLinks.bind(null, id)} question={`Matikan semua tautan tryout ${values.name}? Bila sedang mengerjakan, murid akan keluar.`}><Link2Off size={15} />Matikan tautan</ConfirmButton>}
        </section>}
        <section className="card stack">
          <h2>Tagihan</h2>
          {invoices.data!.length ? <ul className={styles.rows}>{invoices.data!.map((invoice) => <li key={invoice.id}>
            <Link className={styles.row} href={`/admin/les/tagihan?status=${invoice.paid_on ? "lunas" : invoice.voided_at ? "batal" : "belum"}#${invoice.number}`}>
              <div><strong>{rupiah(invoice.amount)}</strong><p className="muted">{invoice.number}</p></div>
              <span className={`${tools.chip} ${invoice.paid_on ? tools.chipGreen : invoice.voided_at ? "" : tools.chipAmber}`}>{invoice.paid_on ? "Lunas" : invoice.voided_at ? "Dibatalkan" : "Belum dibayar"}</span>
            </Link>
          </li>)}</ul> : <p className="muted">Belum ada tagihan.</p>}
        </section>
      </div>
    </div>
    {values.user_id && <TryoutHistory userId={values.user_id} page={page} path={`/admin/murid/${id}`} />}
    <section className="card stack"><h2>Data murid</h2>
      <LearnerForm learner={values} accounts={own ? [own, ...free] : free} />
    </section>
  </main>;
}
