import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, GraduationCap, UserPlus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, dayStart, isoDay, rupiah } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import styles from "../les.module.css";
import type { TutorValues } from "./tutor-form";

export const metadata: Metadata = { title: "Tutor" };

export default async function Tutor() {
  await requireAdmin();
  const today = isoDay(new Date());
  const db = service();
  const [tutors, lessons] = await Promise.all([
    db.from("tutors").select("id,name,subjects,session_fee,active").order("active", { ascending: false }).order("name")
      .returns<Omit<TutorValues, "tutor_hours" | "phone">[]>(),
    db.from("lessons").select("tutor_id").neq("status", "cancelled")
      .gte("starts_at", dayStart(today).toISOString()).lt("starts_at", dayStart(addDays(today, 1)).toISOString()).returns<{ tutor_id: string }[]>(),
  ]);
  if (tutors.error) throw tutors.error;
  if (lessons.error) throw lessons.error;
  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Tutor</h1><p className="muted">Jam tersedia, honor per sesi, dan jadwal mengajar.</p></div>
      <Link className="button" href="/admin/les/tutor/baru"><UserPlus size={16} />Tambah tutor</Link>
    </header>
    <section className="card stack">
      {tutors.data.length ? <ul className={styles.rows}>{tutors.data.map((tutor) => {
        const today = lessons.data.filter(({ tutor_id }) => tutor_id === tutor.id).length;
        return <li key={tutor.id}><Link className={styles.row} href={`/admin/les/tutor/${tutor.id}`}>
          <div><strong>{tutor.name}</strong><p className="muted">{[tutor.subjects, `${rupiah(tutor.session_fee)} per sesi`].filter(Boolean).join(" · ")}</p></div>
          <span className={styles.end}>
            <span className={`${tools.chip} ${tutor.active && today ? tools.chipBlue : ""}`}>{!tutor.active ? "Nonaktif" : today ? `${today} kelas hari ini` : "Kosong hari ini"}</span>
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        </Link></li>;
      })}</ul> : <div className="empty-log"><GraduationCap size={28} /><strong>Belum ada tutor</strong><Link href="/admin/les/tutor/baru">Tambahkan tutor pertama</Link></div>}
    </section>
  </main>;
}
