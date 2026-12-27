import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, clock, dayStart, isDay, isoDay, mondayOf, shortDay, WEEKDAYS } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { scheduleLessons } from "../actions";
import { activeTutors, classNames, lessonFields, type LessonRow } from "../data";
import { ActionForm } from "../forms";
import styles from "../les.module.css";

export const metadata: Metadata = { title: "Jadwal kelas" };

export default async function Kelas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { minggu } = await searchParams;
  const today = isoDay(new Date());
  const monday = mondayOf(isDay(minggu) ? minggu : today);
  const db = service();
  const [lessons, tutors, learners] = await Promise.all([
    db.from("lessons").select(lessonFields)
      .gte("starts_at", dayStart(monday).toISOString()).lt("starts_at", dayStart(addDays(monday, 7)).toISOString())
      .order("starts_at").returns<LessonRow[]>(),
    activeTutors(),
    db.from("learners").select("id,name,level").eq("active", true).order("name").returns<{ id: string; name: string; level: string }[]>(),
  ]);
  if (lessons.error) throw lessons.error;
  if (learners.error) throw learners.error;

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Jadwal kelas</h1><p className="muted">{shortDay(dayStart(monday))} – {shortDay(dayStart(addDays(monday, 6)))}</p></div>
      <nav className={tools.actions} aria-label="Pilih minggu">
        <Link className="button secondary" href={`/admin/les/kelas?minggu=${addDays(monday, -7)}`} aria-label="Minggu sebelumnya"><ArrowLeft size={16} /></Link>
        <Link className="button secondary" href="/admin/les/kelas">Minggu ini</Link>
        <Link className="button secondary" href={`/admin/les/kelas?minggu=${addDays(monday, 7)}`} aria-label="Minggu berikutnya"><ArrowRight size={16} /></Link>
      </nav>
    </header>
    <section className={styles.week} aria-label="Kelas minggu ini">
      {WEEKDAYS.map((name, index) => {
        const day = addDays(monday, index);
        const own = lessons.data.filter(({ starts_at }) => isoDay(starts_at) === day);
        return <div className={styles.day} key={day} data-today={day === today ? "" : undefined}>
          <h3>{name}, {Number(day.slice(8))}</h3>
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
    <section className="card stack" id="baru">
      <h2>Jadwalkan kelas</h2>
      {!tutors.length || !learners.data.length
        ? <p className="notice">Tambahkan <Link href="/admin/les/tutor#baru">tutor</Link> dan <Link href="/admin/les/murid#baru">murid</Link> dulu.</p>
        : <ActionForm action={scheduleLessons} submit="Simpan jadwal">
          <div className={styles.fields}>
            <label className={tools.field}>Tutor<select name="tutor" required defaultValue="">
              <option value="" disabled>Pilih tutor</option>
              {tutors.map(({ id, name, subjects }) => <option key={id} value={id}>{name}{subjects && ` · ${subjects}`}</option>)}
            </select></label>
            <label className={tools.field}>Mata pelajaran<input name="subject" required maxLength={80} /></label>
            <label className={tools.field}>Mulai (WIB)<input name="starts" type="datetime-local" required /></label>
            <label className={tools.field}>Durasi (menit)<input name="minutes" type="number" min={15} max={480} step={5} defaultValue={90} required /></label>
            <label className={tools.field}>Ulangi berapa minggu<input name="weeks" type="number" min={1} max={26} defaultValue={1} required /></label>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <strong id="pilih-murid">Murid</strong>
            <div className={styles.picker} role="group" aria-labelledby="pilih-murid">
              {learners.data.map(({ id, name, level }) => <label key={id}><input type="checkbox" name="learner" value={id} />{name}{level && <span className="muted">{level}</span>}</label>)}
            </div>
          </div>
          <div className={styles.fields}>
            <label className={tools.field}>Cara belajar<select name="mode" defaultValue="offline"><option value="offline">Tatap muka</option><option value="online">Online</option></select></label>
            <label className={tools.field}>Tempat, atau tautan Zoom / Google Meet<input name="place" maxLength={500} /></label>
          </div>
          <p className="muted">Pilih satu murid untuk privat, atau beberapa untuk grup. Bila satu tanggal saja bentrok, tidak ada jadwal yang disimpan.</p>
        </ActionForm>}
    </section>
  </main>;
}
