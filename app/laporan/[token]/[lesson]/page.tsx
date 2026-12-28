import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { DeadLink, PublicFrame } from "@/components/public-frame";
import { dayLabel, timeRange } from "@/lib/les";
import { readTutorLink } from "../tutor-link";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Laporan les", robots: { index: false, follow: false } };

export default async function Laporan({ params }: { params: Promise<{ token: string; lesson: string }> }) {
  await connection();
  const { token, lesson: id } = await params;
  const tutor = await readTutorLink(token);
  if (!tutor) return <DeadLink />;
  const home = `/laporan/${token}`;
  const back = <Link href={home}><ArrowLeft size={15} style={{ verticalAlign: "-2px" }} /> Semua sesi</Link>;
  const lesson = tutor.waiting.find((row) => row.id === id);
  if (!lesson) return <PublicFrame title="Tidak perlu laporan" detail="Laporan sesi ini sudah masuk, atau jadwalnya berubah.">{back}</PublicFrame>;
  return <PublicFrame title={`Laporan ${lesson.subject}`} detail={`${dayLabel(lesson.starts_at)}, ${timeRange(lesson.starts_at, lesson.ends_at)} WIB`}>
    {back}
    <ReportForm token={token} lesson={id} learners={lesson.learners} home={home} left={tutor.waiting.length - 1} />
  </PublicFrame>;
}
