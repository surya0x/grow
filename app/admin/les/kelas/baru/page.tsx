import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { isDay, nextWeekly } from "@/lib/les";
import { service } from "@/lib/supabase";
import { isCycleId as isId } from "../../../jadwal/dates";
import { activeLearners, activeTutors, lessonFields, type LessonRow } from "../../data";
import { LessonForm, type LessonValues } from "../lesson-form";
import { lessonValues } from "../lesson-values";

export const metadata: Metadata = { title: "Jadwalkan kelas" };

/** The address can fill the form: ?murid, ?tutor and ?tanggal, or ?dari to repeat an earlier class. */
export default async function KelasBaru({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { murid, tutor, tanggal, dari } = await searchParams;
  const [tutors, learners, source] = await Promise.all([
    activeTutors(), activeLearners(),
    isId(dari) ? service().from("lessons").select(lessonFields).eq("id", dari).returns<LessonRow[]>().maybeSingle() : null,
  ]);
  if (source?.error) throw source.error;
  const values: LessonValues = source?.data
    ? { ...lessonValues(source.data), starts: nextWeekly(new Date(source.data.starts_at), new Date()) }
    : {};
  if (isId(murid)) values.learners = [murid];
  if (isId(tutor)) values.tutor = tutor;
  if (isDay(tanggal)) values.starts = new Date(`${tanggal}T15:00:00+07:00`);
  if (!tutors.some(({ id }) => id === values.tutor)) values.tutor = tutors.length === 1 ? tutors[0].id : undefined;

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Jadwalkan kelas</h1><p className="muted">{source?.data ? "Isinya disalin dari kelas sebelumnya. Periksa lagi waktunya." : "Sekali, atau berulang tiap minggu."}</p></div>
      <Link className="button secondary" href="/admin/les/kelas"><ArrowLeft size={16} />Jadwal kelas</Link>
    </header>
    <section className="card stack">
      {tutors.length && learners.length
        ? <LessonForm values={values} tutors={tutors} learners={learners} />
        : <p className="notice">Tambahkan {!tutors.length && <Link href="/admin/les/tutor/baru">tutor</Link>}{!tutors.length && !learners.length && " dan "}{!learners.length && <Link href="/admin/murid/baru">murid</Link>} dulu.</p>}
    </section>
  </main>;
}
