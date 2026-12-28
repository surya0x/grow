import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, CalendarX2, ChevronDown, ChevronLeft, ChevronRight, PencilLine, RotateCcw } from "lucide-react";
import { ReportFields } from "@/components/report-fields";
import { requireAdmin } from "@/lib/auth";
import { dayLabel, LESSON_STATUS, rupiah, timeRange, tutorLinkText, type LessonStatus } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId } from "../../../jadwal/dates";
import { cancelLesson, createTutorLink, reopenLesson, reportLesson } from "../../actions";
import { activeLearners, activeTutors, lessonFields, soloTutor, type LessonRow } from "../../data";
import { ActionForm, ConfirmButton, ShareLink } from "../../forms";
import styles from "../../les.module.css";
import { Reminders } from "../../lesson-row";
import { LessonForm } from "../lesson-form";
import { lessonValues } from "../lesson-values";

export const metadata: Metadata = { title: "Detail kelas" };

async function EditLesson({ lesson, following }: { lesson: LessonRow; following: number }) {
  const [current, learners] = await Promise.all([activeTutors(), activeLearners()]);
  // Whoever is already in the class stays selectable, even after leaving Grow.
  const tutors = current.some(({ id }) => id === lesson.tutor.id) ? current : [{ ...lesson.tutor, subjects: "nonaktif" }, ...current];
  const own = lesson.lesson_learners.map(({ learner }) => learner);
  const members = new Set(own.map(({ id }) => id));
  const active = new Map(learners.map((learner) => [learner.id, learner]));
  const options = [...own.map(({ id, name }) => active.get(id) ?? { id, name, level: "nonaktif" }), ...learners.filter(({ id }) => !members.has(id))];
  return <details className={tools.accordion}>
    <summary><span className={tools.accordionSummaryLabel}><PencilLine size={16} />Ubah atau batalkan kelas</span><ChevronDown size={16} className={tools.accordionChevron} /></summary>
    <div className={tools.accordionBody}>
      <LessonForm lesson={lesson.id} values={lessonValues(lesson)} tutors={tutors} learners={options} following={following} />
      <div className={tools.actions}>
        <ConfirmButton action={cancelLesson.bind(null, lesson.id, false)} question="Batalkan sesi ini? Kuota murid tidak berkurang.">
          <CalendarX2 size={15} />Batalkan sesi ini
        </ConfirmButton>
        {following > 0 && <ConfirmButton action={cancelLesson.bind(null, lesson.id, true)} question={`Batalkan sesi ini dan ${following} sesi berikutnya dalam jadwal berulang ini?`}>
          <CalendarX2 size={15} />Batalkan bersama {following} berikutnya
        </ConfirmButton>}
      </div>
    </div>
  </details>;
}

export default async function DetailKelas({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const db = service();
  const found = await db.from("lessons").select(lessonFields).eq("id", id).returns<LessonRow[]>().maybeSingle();
  if (found.error) throw found.error;
  const lesson = found.data;
  if (!lesson) notFound();
  const siblings = lesson.series_id
    ? await db.from("lessons").select("id,status").eq("series_id", lesson.series_id).order("starts_at").returns<{ id: string; status: LessonStatus }[]>()
    : null;
  if (siblings?.error) throw siblings.error;
  const series = siblings?.data.filter((row) => row.status !== "cancelled" || row.id === id) ?? [];
  const position = series.findIndex((row) => row.id === id);
  const following = series.slice(position + 1).filter(({ status }) => status === "scheduled").length;

  const solo = await soloTutor();
  const scheduled = lesson.status === "scheduled";
  const started = new Date(lesson.starts_at) <= new Date();
  const learners = lesson.lesson_learners
    .map(({ learner, ...report }) => ({ ...learner, ...report }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  return <main className="shell stack">
    <header className="overview-head">
      <div>
        <h1>{lesson.subject}</h1>
        <p className="muted">{dayLabel(lesson.starts_at)}, {timeRange(lesson.starts_at, lesson.ends_at)} WIB · <Link href={`/admin/les/tutor/${lesson.tutor.id}`}>{lesson.tutor.name}</Link></p>
      </div>
      <div className={tools.actions}>
        <Link className="button secondary" href={`/admin/les/kelas/baru?dari=${id}`}><CalendarPlus size={16} />Jadwalkan lagi</Link>
        <Link className="button secondary" href="/admin/les/kelas"><ArrowLeft size={16} />Jadwal kelas</Link>
      </div>
    </header>
    <div className={tools.metaRow}>
      <span className={`${tools.chip} ${lesson.status === "done" ? tools.chipGreen : lesson.status === "cancelled" ? tools.chipRose : tools.chipBlue}`}>{LESSON_STATUS[lesson.status]}</span>
      <span>{learners.map(({ id, name }, index) => <span key={id}>{index > 0 && ", "}<Link href={`/admin/murid/${id}`}>{name}</Link></span>)}</span>
      <span>{lesson.mode === "online" ? <a href={lesson.meeting_url!} target="_blank" rel="noreferrer">Buka kelas online</a> : lesson.place || "Tatap muka"}</span>
      {lesson.tutor_fee !== null && <span>Honor {rupiah(lesson.tutor_fee)}{lesson.payroll_id && " · sudah dibayar"}</span>}
      {lesson.reported_via && <span>Laporan diisi {lesson.reported_via === "link" ? "tutor" : "admin"}</span>}
      {series.length > 1 && <span className={styles.series}>
        {position > 0 && <Link href={`/admin/les/kelas/${series[position - 1].id}`} aria-label="Sesi sebelumnya"><ChevronLeft size={16} /></Link>}
        Sesi {position + 1} dari {series.length}
        {position < series.length - 1 && <Link href={`/admin/les/kelas/${series[position + 1].id}`} aria-label="Sesi berikutnya"><ChevronRight size={16} /></Link>}
      </span>}
    </div>
    {lesson.status === "cancelled" && <p className="notice">Sesi ini dibatalkan. Kuota murid tidak berkurang dan waktunya bisa dipakai lagi.</p>}
    {lesson.status !== "cancelled" && !(scheduled && !started) && <div className={scheduled && !solo ? styles.split : undefined}>
      <section className="card stack">
        <h2>Laporan belajar</h2>
        <ActionForm key={lesson.status} action={reportLesson.bind(null, id, !scheduled)} submit={scheduled ? "Simpan laporan" : "Perbarui catatan"}>
          {scheduled && <p className="muted">Hadir dan tanpa kabar memakai satu pertemuan. Izin tidak mengurangi kuota.</p>}
          <ReportFields learners={learners} topic={lesson.topic ?? ""} fixedAttendance={!scheduled} />
        </ActionForm>
        {!scheduled && <ConfirmButton action={reopenLesson.bind(null, id)} question="Buka lagi kehadiran sesi ini? Kuota murid akan dikembalikan.">
          <RotateCcw size={15} />Perbaiki kehadiran
        </ConfirmButton>}
      </section>
      {scheduled && !solo && <section className="card stack">
        <h2>Minta laporan tutor</h2>
        <ShareLink action={createTutorLink.bind(null, lesson.tutor.id)} phone={lesson.tutor.phone}
          message={tutorLinkText(lesson.tutor.name, 1, "{url}")}
          note={`Membuka semua sesi ${lesson.tutor.name}, termasuk yang ini.`} />
      </section>}
    </div>}
    {scheduled && !started && <section className="card stack">
      <h2>Ingatkan orang tua</h2>
      <p className="muted">Laporan bisa diisi setelah kelas dimulai.</p>
      <Reminders lesson={lesson} />
    </section>}
    {scheduled && <EditLesson lesson={lesson} following={following} />}
  </main>;
}
