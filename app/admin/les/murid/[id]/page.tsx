import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChartNoAxesCombined, Link2Off } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ATTENDANCE, recapText, rupiah, shortDay } from "@/lib/les";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId } from "../../../jadwal/dates";
import { createRecapLink, revokeRecapLink } from "../../actions";
import { invoiceFields, lessonFields, type InvoiceRow, type LearnerOverview, type LessonRow } from "../../data";
import { ConfirmButton, ShareLink } from "../../forms";
import styles from "../../les.module.css";
import { LessonLink } from "../../lesson-row";
import { LearnerForm, type LearnerValues } from "../learner-form";

export const metadata: Metadata = { title: "Profil murid les" };

export default async function ProfilMurid({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const db = service();
  const [learner, overview, ids, invoices, link, accounts] = await Promise.all([
    db.from("learners").select("*").eq("id", id).returns<LearnerValues[]>().maybeSingle(),
    db.from("learner_overview").select("*").eq("id", id).returns<LearnerOverview[]>().maybeSingle(),
    db.from("lesson_learners").select("lesson:lessons!inner(id,starts_at)").eq("learner_id", id)
      .order("lesson(starts_at)", { ascending: false }).limit(30).returns<{ lesson: { id: string } }[]>(),
    db.from("invoices").select(invoiceFields).eq("learner_id", id).order("issued_on", { ascending: false }).limit(12).returns<InvoiceRow[]>(),
    db.rpc("learner_link_expiry", { p_learner: id }),
    loadStudents(),
  ]);
  for (const { error } of [learner, overview, ids, invoices, link]) if (error) throw error;
  if (!learner.data || !overview.data) notFound();
  const lessons = await db.from("lessons").select(lessonFields).in("id", ids.data!.map(({ lesson }) => lesson.id))
    .order("starts_at", { ascending: false }).returns<LessonRow[]>();
  if (lessons.error) throw lessons.error;
  const { data: values } = learner;
  const { used, sessions, term_number } = overview.data;

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>{values.name}</h1><p className="muted">{values.level || "Murid les"}</p></div>
      <div className={tools.actions}>
        {values.user_id && <Link className="button secondary" href={`/admin/murid?murid=${values.user_id}`}><ChartNoAxesCombined size={16} />Hasil tryout</Link>}
        <Link className="button secondary" href="/admin/les/murid"><ArrowLeft size={16} />Murid les</Link>
      </div>
    </header>
    <div className={styles.split}>
      <div className="stack">
        {sessions !== null && <section className="card stack">
          <div className={tools.headingRow}><h2>Paket ke-{term_number}</h2><strong>{used} dari {sessions} pertemuan terpakai</strong></div>
          <div className={styles.quota} role="progressbar" aria-label="Pertemuan terpakai" aria-valuemin={0} aria-valuemax={sessions} aria-valuenow={used}>
            <span style={{ width: `${100 * used / sessions}%` }} />
          </div>
        </section>}
        <section className="card stack">
          <h2>Riwayat kelas</h2>
          {lessons.data.length ? <ul className={styles.rows}>{lessons.data.map((lesson) => {
            const own = lesson.lesson_learners.find((entry) => entry.learner.id === id)!;
            return <li key={lesson.id} className="stack" style={{ gap: 6 }}>
              <LessonLink lesson={lesson} showDay />
              {own.attendance && <p className="muted">{ATTENDANCE[own.attendance]}{lesson.topic && ` · ${lesson.topic}`}</p>}
            </li>;
          })}</ul> : <p className="muted">Belum ada kelas.</p>}
        </section>
      </div>
      <div className="stack">
        <section className="card stack">
          <h2>Rekap untuk orang tua</h2>
          <ShareLink action={createRecapLink.bind(null, id)} label={link.data ? "Buat ulang tautan" : "Buat tautan rekap"} phone={values.guardian_phone}
            message={recapText(values, "{url}")}
            note={link.data
              ? `Ada tautan aktif sampai ${shortDay(link.data as string)}. Demi keamanan alamatnya tidak disimpan, jadi membuat ulang akan mematikan yang lama.`
              : "Berisi jadwal dan laporan belajar anak ini saja. Tidak menampilkan murid lain, nomor telepon, atau tagihan."} />
          {link.data && <ConfirmButton action={revokeRecapLink.bind(null, id)} question="Matikan tautan rekap ini? Orang tua tidak bisa membukanya lagi."><Link2Off size={15} />Matikan tautan</ConfirmButton>}
        </section>
        <section className="card stack">
          <h2>Tagihan</h2>
          {invoices.data!.length ? <ul className={styles.rows}>{invoices.data!.map((invoice) => <li className={styles.row} key={invoice.id}>
            <div><strong>{rupiah(invoice.amount)}</strong><p className="muted">{invoice.number}</p></div>
            <span className={`${tools.chip} ${invoice.paid_on ? tools.chipGreen : invoice.voided_at ? "" : tools.chipAmber}`}>{invoice.paid_on ? "Lunas" : invoice.voided_at ? "Dibatalkan" : "Belum dibayar"}</span>
          </li>)}</ul> : <p className="muted">Belum ada tagihan.</p>}
          <Link href="/admin/les/tagihan">Kelola tagihan</Link>
        </section>
      </div>
    </div>
    <section className="card stack"><h2>Data murid</h2><LearnerForm learner={values} accounts={accounts} /></section>
  </main>;
}
