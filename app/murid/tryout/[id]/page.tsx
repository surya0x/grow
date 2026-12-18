import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { service } from "@/lib/supabase";
import { validAttemptId, type Exam } from "../exam-data";
import { ExamWorkspace } from "./workspace";

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStudent();
  const { id } = await params;
  if (!validAttemptId(id)) notFound();
  const { data, error } = await service().rpc("read_exam", { p_user: user.id, p_attempt: id });
  if (error) throw new Error("Tryout tidak dapat dimuat.");
  if (!data) notFound();
  const exam = data as Exam;
  if (exam.finished_at) redirect(`/murid/hasil/${id}`);
  return <ExamWorkspace key={id} exam={exam} serverNow={Date.now()} />;
}
