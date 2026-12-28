import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, CalendarPlus, Link2Off, MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { shortDay, tutorLinkText, whatsappUrl } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId } from "../../../jadwal/dates";
import { createTutorLink, revokeTutorLinks } from "../../actions";
import { lessonFields, type LessonRow } from "../../data";
import { ConfirmButton, ShareLink } from "../../forms";
import styles from "../../les.module.css";
import { LessonLink } from "../../lesson-row";
import { TutorForm, type TutorValues } from "../tutor-form";

export const metadata: Metadata = { title: "Profil tutor" };

export default async function ProfilTutor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const db = service();
  const [tutor, lessons, link] = await Promise.all([
    db.from("tutors").select("*,tutor_hours(weekday,opens,closes)").eq("id", id).returns<TutorValues[]>().maybeSingle(),
    db.from("lessons").select(lessonFields).eq("tutor_id", id).eq("status", "scheduled").order("starts_at").limit(15).returns<LessonRow[]>(),
    db.rpc("tutor_link_expiry", { p_tutor: id }),
  ]);
  if (tutor.error) throw tutor.error;
  if (lessons.error) throw lessons.error;
  if (link.error) throw link.error;
  if (!tutor.data) notFound();
  const { name, subjects, phone, active } = tutor.data;
  const waiting = lessons.data.filter(({ ends_at }) => new Date(ends_at) < new Date()).length;
  const profile = `Halo 🙏\nPerkenalkan tutor di Grow Learning Center:\n${name}${subjects && `\nMengajar: ${subjects}`}`;
  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>{name}</h1><p className="muted">{subjects || "Tutor"}</p></div>
      <div className={tools.actions}>
        {active && <Link className="button" href={`/admin/les/kelas/baru?tutor=${id}`}><CalendarPlus size={16} />Jadwalkan kelas</Link>}
        <a className="button secondary" target="_blank" rel="noreferrer" href={whatsappUrl(null, profile)}><MessageCircle size={16} />Bagikan profil</a>
        <Link className="button secondary" href="/admin/les/gaji"><Banknote size={16} />Honor</Link>
        <Link className="button secondary" href="/admin/les/tutor"><ArrowLeft size={16} />Semua tutor</Link>
      </div>
    </header>
    <div className={styles.split}>
    <section className="card stack">
      <h2>Kelas terjadwal</h2>
      {lessons.data.length ? <ul className={styles.rows}>{lessons.data.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} showDay /></li>)}</ul>
        : <p className="muted">Belum ada kelas terjadwal.</p>}
    </section>
    {active && <section className="card stack">
      <h2>Tautan tutor</h2>
      <ShareLink action={createTutorLink.bind(null, id)} live={Boolean(link.data)} phone={phone} message={tutorLinkText(name, waiting, "{url}")}
        note="Satu tautan untuk melihat jadwal dan mengisi semua laporan, tanpa login. Berlaku 90 hari." />
      {link.data && <>
        <p className="muted">Ada tautan aktif sampai {shortDay(link.data as string)}. Mengirim lagi tidak mematikan yang lama.</p>
        <ConfirmButton action={revokeTutorLinks.bind(null, id)} question={`Matikan semua tautan ${name}?`}><Link2Off size={15} />Matikan semua tautan</ConfirmButton>
      </>}
    </section>}
    </div>
    <section className="card stack"><h2>Data tutor</h2><TutorForm tutor={tutor.data} /></section>
  </main>;
}
