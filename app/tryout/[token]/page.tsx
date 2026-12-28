import type { Metadata } from "next";
import { connection } from "next/server";
import { DeadLink, PublicFrame } from "@/components/public-frame";
import { SubmitButton } from "@/components/submit-button";
import { readStudentLink } from "@/lib/share-link";
import { enterTryout } from "./actions";

export const metadata: Metadata = { title: "Tryout", robots: { index: false, follow: false } };

export default async function MasukTryout({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const student = await readStudentLink(token);
  if (!student) return <DeadLink />;
  return <PublicFrame title={`Halo, ${student.name}`} detail="Tautan ini membuka jadwal, tryout, dan hasil belajarmu di Grow.">
    <form action={enterTryout.bind(null, token)}><SubmitButton pendingLabel="Membuka…">Masuk sebagai {student.name}</SubmitButton></form>
    <p className="muted">Bukan {student.name}? Tutup halaman ini dan kabari Grow. Waktu tryout baru berjalan setelah kamu menekan Mulai di halaman berikutnya.</p>
  </PublicFrame>;
}
