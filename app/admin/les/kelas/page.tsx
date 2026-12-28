import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarPlus, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, clock, dayStart, isDay, isoDay, mondayOf, shortDay, WEEKDAYS } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { classNames, lessonFields, type LessonRow } from "../data";
import styles from "../les.module.css";

export const metadata: Metadata = { title: "Jadwal kelas" };

export default async function Kelas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { minggu } = await searchParams;
  const today = isoDay(new Date());
  const monday = mondayOf(isDay(minggu) ? minggu : today);
  const lessons = await service().from("lessons").select(lessonFields)
    .gte("starts_at", dayStart(monday).toISOString()).lt("starts_at", dayStart(addDays(monday, 7)).toISOString())
    .order("starts_at").returns<LessonRow[]>();
  if (lessons.error) throw lessons.error;

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Jadwal kelas</h1><p className="muted">{shortDay(dayStart(monday))} – {shortDay(dayStart(addDays(monday, 6)))}</p></div>
      <nav className={tools.actions} aria-label="Pilih minggu">
        <Link className="button secondary" href={`/admin/les/kelas?minggu=${addDays(monday, -7)}`} aria-label="Minggu sebelumnya"><ArrowLeft size={16} /></Link>
        <Link className="button secondary" href="/admin/les/kelas">Minggu ini</Link>
        <Link className="button secondary" href={`/admin/les/kelas?minggu=${addDays(monday, 7)}`} aria-label="Minggu berikutnya"><ArrowRight size={16} /></Link>
        <Link className="button" href="/admin/les/kelas/baru"><CalendarPlus size={16} />Jadwalkan kelas</Link>
      </nav>
    </header>
    <section className={styles.week} aria-label="Kelas minggu ini">
      {WEEKDAYS.map((name, index) => {
        const day = addDays(monday, index);
        const own = lessons.data.filter(({ starts_at }) => isoDay(starts_at) === day);
        return <div className={styles.day} key={day} data-today={day === today ? "" : undefined}>
          <h3>{name}, {Number(day.slice(8))}<Link href={`/admin/les/kelas/baru?tanggal=${day}`} aria-label={`Jadwalkan kelas ${name}, ${shortDay(dayStart(day))}`}><Plus size={15} /></Link></h3>
          {own.map((lesson) => <Link className={styles.slot} key={lesson.id} data-status={lesson.status} href={`/admin/les/kelas/${lesson.id}`}>
            <strong>{clock(lesson.starts_at)} {lesson.subject}</strong>
            <span>{lesson.tutor.name}</span>
            <span>{lesson.lesson_learners.length > 2 ? `${lesson.lesson_learners.length} murid` : classNames(lesson)}</span>
          </Link>)}
          {!own.length && <p className={styles.free}>Kosong</p>}
        </div>;
      })}
    </section>
    {!lessons.data.length && <p className="notice">Belum ada kelas minggu ini.</p>}
  </main>;
}
