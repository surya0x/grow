import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarX2, MessageCircle, RotateCcw } from "lucide-react";
import { ReportFields } from "@/components/report-fields";
import { requireAdmin } from "@/lib/auth";
import { dayLabel, LESSON_STATUS, reminderText, reportRequestText, rupiah, timeRange, whatsappUrl } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId, localWib } from "../../../jadwal/dates";
import { cancelLesson, createReportLink, moveLesson, reopenLesson, reportLesson } from "../../actions";
import { activeTutors, lessonFields, type LessonRow } from "../../data";
import { ActionForm, ConfirmButton, ShareLink } from "../../forms";
import styles from "../../les.module.css";

export const metadata: Metadata = { title: "Detail kelas" };

export default async function DetailKelas({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [found, tutors] = await Promise.all([
    service().from("lessons").select(lessonFields).eq("id", id).returns<LessonRow[]>().maybeSingle(),
    activeTutors(),
  ]);
  if (found.error) throw found.error;
  const lesson = found.data;
  if (!lesson) notFound();
  const scheduled = lesson.status === "scheduled";
  const started = new Date(lesson.starts_at) <= new Date();
  const learners = lesson.lesson_learners
    .map(({ learner, ...report }) => ({ ...learner, ...report }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  return <main className="shell stack">
    <header className="overview-head">
      <div>
        <h1>{lesson.subject}</h1>
        <p className="muted">{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB · {lesson.tutor.name}</p>
      </div>
      <Link className="button secondary" href="/admin/les/kelas"><ArrowLeft size={16} />Jadwal kelas</Link>
    </header>
    <div className={tools.metaRow}>
      <span className={`${tools.chip} ${lesson.status === "done" ? tools.chipGreen : lesson.status === "cancelled" ? tools.chipRose : tools.chipBlue}`}>{LESSON_STATUS[lesson.status]}</span>
      <span>{lesson.mode === "online" ? <a href={lesson.meeting_url!} target="_blank" rel="noreferrer">Buka kelas online</a> : lesson.place || "Tatap muka"}</span>
      {lesson.tutor_fee !== null && <span>Honor {rupiah(lesson.tutor_fee)}{lesson.payroll_id && " · sudah dibayar"}</span>}
      {lesson.reported_via && <span>Laporan diisi {lesson.reported_via === "link" ? "tutor" : "admin"}</span>}
    </div>
    {lesson.status !== "cancelled" && <div className={styles.split}>
      <section className="card stack">
        <h2>Laporan belajar</h2>
        {scheduled && !started
          ? <p className="notice">Laporan bisa diisi setelah kelas dimulai.</p>
          : <ActionForm key={lesson.status} action={reportLesson.bind(null, id, !scheduled)} submit={scheduled ? "Simpan laporan" : "Perbarui catatan"}>
            {scheduled && <p className="muted">Hadir dan tanpa kabar memakai satu pertemuan. Izin tidak mengurangi kuota.</p>}
            <ReportFields learners={learners} topic={lesson.topic ?? ""} fixedAttendance={!scheduled} />
          </ActionForm>}
        {lesson.status === "done" && <ConfirmButton action={reopenLesson.bind(null, id)} question="Buka lagi kehadiran sesi ini? Kuota murid akan dikembalikan.">
          <RotateCcw size={15} />Perbaiki kehadiran
        </ConfirmButton>}
      </section>
      <div className="stack">
        {scheduled && <section className="card stack">
          <h2>Minta laporan tutor</h2>
          <ShareLink action={createReportLink.bind(null, id)} label="Buat tautan laporan" phone={lesson.tutor.phone}
            message={reportRequestText({ tutor: lesson.tutor.name, subject: lesson.subject, starts_at: lesson.starts_at }, "{url}")}
            note="Hanya untuk sesi ini dan hanya bisa dipakai sekali. Membuat tautan baru mematikan yang lama." />
        </section>}
        {scheduled && !started && <section className="card stack">
          <h2>Ingatkan orang tua</h2>
          <ul className={styles.rows}>{learners.map((learner) => <li className={styles.row} key={learner.id}>
            <strong>{learner.name}</strong>
            <a className="button secondary" target="_blank" rel="noreferrer" href={whatsappUrl(learner.guardian_phone, reminderText(learner, { ...lesson, tutor: lesson.tutor.name }))}>
              <MessageCircle size={15} />WhatsApp
            </a>
          </li>)}</ul>
        </section>}
        {scheduled && <section className="card stack">
          <h2>Pindah jadwal</h2>
          <ActionForm action={moveLesson.bind(null, id)} submit="Pindahkan">
            <label className={tools.field}>Tutor<select name="tutor" defaultValue={lesson.tutor.id}>
              {tutors.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <label className={tools.field}>Mulai (WIB)<input name="starts" type="datetime-local" required defaultValue={localWib(new Date(lesson.starts_at))} /></label>
            <label className={tools.field}>Durasi (menit)<input name="minutes" type="number" min={15} max={480} step={5} required defaultValue={(Date.parse(lesson.ends_at) - Date.parse(lesson.starts_at)) / 60000} /></label>
          </ActionForm>
          <ConfirmButton action={cancelLesson.bind(null, id)} question="Batalkan sesi ini? Sesi lain dalam jadwal berulang tetap ada.">
            <CalendarX2 size={15} />Batalkan sesi ini
          </ConfirmButton>
        </section>}
      </div>
    </div>}
  </main>;
}
