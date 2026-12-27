import type { Metadata } from "next";
import { connection } from "next/server";
import { DeadLink, PublicFrame } from "@/components/public-frame";
import { dayLabel, timeRange } from "@/lib/les";
import { tokenHash } from "@/lib/share-link";
import { service } from "@/lib/supabase";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Laporan les", robots: { index: false, follow: false } };

type TutorLink = { subject: string; starts_at: string; ends_at: string; tutor: string; learners: { id: string; name: string }[] };

export default async function Laporan({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const hash = tokenHash(token);
  if (!hash) return <DeadLink />;
  const { data, error } = await service().rpc("read_tutor_link", { p_hash: hash });
  if (error) throw new Error("Tautan tidak dapat dibuka.");
  const lesson = data as TutorLink | null;
  if (!lesson) return <DeadLink />;
  const detail = `${dayLabel(lesson.starts_at)}, ${timeRange(lesson.starts_at, lesson.ends_at)} WIB · ${lesson.tutor}`;
  return <PublicFrame title={`Laporan ${lesson.subject}`} detail={detail}>
    {new Date(lesson.starts_at) > new Date()
      ? <p className="notice">Kelas belum dimulai. Buka lagi tautan ini setelah mengajar.</p>
      : <ReportForm token={token} learners={lesson.learners} />}
  </PublicFrame>;
}
