import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { whatsappUrl } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId } from "../../../jadwal/dates";
import { lessonFields, type LessonRow } from "../../data";
import styles from "../../les.module.css";
import { LessonLink } from "../../lesson-row";
import { TutorForm, type TutorValues } from "../tutor-form";

export const metadata: Metadata = { title: "Profil tutor" };

export default async function ProfilTutor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const db = service();
  const [tutor, lessons] = await Promise.all([
    db.from("tutors").select("*,tutor_hours(weekday,opens,closes)").eq("id", id).returns<TutorValues[]>().maybeSingle(),
    db.from("lessons").select(lessonFields).eq("tutor_id", id).eq("status", "scheduled").order("starts_at").limit(15).returns<LessonRow[]>(),
  ]);
  if (tutor.error) throw tutor.error;
  if (lessons.error) throw lessons.error;
  if (!tutor.data) notFound();
  const { name, subjects } = tutor.data;
  const profile = `Halo 🙏\nPerkenalkan tutor di Grow Learning Center:\n${name}${subjects && `\nMengajar: ${subjects}`}`;
  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>{name}</h1><p className="muted">{subjects || "Tutor"}</p></div>
      <div className={tools.actions}>
        <a className="button secondary" target="_blank" rel="noreferrer" href={whatsappUrl(null, profile)}><MessageCircle size={16} />Bagikan profil</a>
        <Link className="button secondary" href="/admin/les/tutor"><ArrowLeft size={16} />Semua tutor</Link>
      </div>
    </header>
    <section className="card stack">
      <h2>Kelas terjadwal</h2>
      {lessons.data.length ? <ul className={styles.rows}>{lessons.data.map((lesson) => <li key={lesson.id}><LessonLink lesson={lesson} showDay /></li>)}</ul>
        : <p className="muted">Belum ada kelas terjadwal.</p>}
    </section>
    <section className="card stack"><h2>Data tutor</h2><TutorForm tutor={tutor.data} /></section>
  </main>;
}
