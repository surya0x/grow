import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { loadStudents } from "@/lib/students";
import { learnerOverviews } from "../../les/data";
import { LearnerForm } from "../learner-form";

export const metadata: Metadata = { title: "Tambah murid" };

export default async function MuridBaru() {
  await requireAdmin();
  const [learners, accounts] = await Promise.all([learnerOverviews(), loadStudents()]);
  const linked = new Set(learners.map(({ user_id }) => user_id));
  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Tambah murid les</h1><p className="muted">Akun tryout tidak perlu ditambah di sini. Akun itu muncul setelah murid masuk dengan Google.</p></div>
      <Link className="button secondary" href="/admin/murid"><ArrowLeft size={16} />Semua murid</Link>
    </header>
    <section className="card stack"><LearnerForm accounts={accounts.filter(({ id }) => !linked.has(id))} /></section>
  </main>;
}
