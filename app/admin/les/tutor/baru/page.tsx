import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { TutorForm } from "../tutor-form";

export const metadata: Metadata = { title: "Tambah tutor" };

export default async function TutorBaru() {
  await requireAdmin();
  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Tambah tutor</h1><p className="muted">Honor dipakai untuk setiap sesi yang laporannya masuk.</p></div>
      <Link className="button secondary" href="/admin/les/tutor"><ArrowLeft size={16} />Semua tutor</Link>
    </header>
    <section className="card stack"><TutorForm /></section>
  </main>;
}
