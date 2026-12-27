import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import type { LearnerOverview } from "../data";
import styles from "../les.module.css";
import { LearnerForm } from "./learner-form";

export const metadata: Metadata = { title: "Murid les" };

export default async function MuridLes() {
  await requireAdmin();
  const [learners, accounts] = await Promise.all([
    service().from("learner_overview").select("*").order("active", { ascending: false }).order("name").returns<LearnerOverview[]>(),
    loadStudents(),
  ]);
  if (learners.error) throw learners.error;
  return <main className="shell stack">
    <header className="overview-head"><div><h1>Murid les</h1><p className="muted">Paket, sisa pertemuan, dan tagihan tiap murid.</p></div></header>
    <section className="card stack">
      {learners.data.length ? <ul className={styles.rows}>{learners.data.map((learner) => <li key={learner.id}>
        <Link className={styles.row} href={`/admin/les/murid/${learner.id}`}>
          <div><strong>{learner.name}</strong><p className="muted">{[learner.level, learner.guardian_name].filter(Boolean).join(" · ") || "Tanpa keterangan"}</p></div>
          <span className={styles.end}>
            {learner.unpaid > 0 && <span className={`${tools.chip} ${tools.chipAmber}`}>{learner.unpaid} belum dibayar</span>}
            {!learner.active ? <span className={tools.chip}>Nonaktif</span>
              : <span className={`${tools.chip} ${tools.chipBlue}`}>{learner.used}/{learner.sessions} pertemuan</span>}
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        </Link>
      </li>)}</ul> : <div className="empty-log"><Users size={28} /><strong>Belum ada murid les</strong><p>Tambahkan murid pertama di bawah.</p></div>}
    </section>
    <section className="card stack" id="baru"><h2>Tambah murid</h2><LearnerForm accounts={accounts} /></section>
  </main>;
}
