import "server-only";
import type { Attendance, LessonStatus } from "@/lib/les";
import { service } from "@/lib/supabase";

export type LessonRow = {
  id: string; subject: string; mode: "offline" | "online"; place: string; meeting_url: string | null;
  starts_at: string; ends_at: string; status: LessonStatus; topic: string | null; reported_via: "link" | "admin" | null;
  tutor_fee: number | null; payroll_id: string | null;
  tutor: { id: string; name: string; phone: string | null };
  lesson_learners: {
    attendance: Attendance | null; good: string; practice: string; homework: string;
    learner: { id: string; name: string; guardian_name: string; guardian_phone: string | null };
  }[];
};

export const lessonFields = "id,subject,mode,place,meeting_url,starts_at,ends_at,status,topic,reported_via,tutor_fee,payroll_id," +
  "tutor:tutors(id,name,phone),lesson_learners(attendance,good,practice,homework,learner:learners(id,name,guardian_name,guardian_phone))";

export const classNames = (lesson: LessonRow) => lesson.lesson_learners.map(({ learner }) => learner.name).join(", ");

export type LearnerOverview = {
  id: string; name: string; level: string; guardian_name: string; guardian_phone: string | null; active: boolean;
  term_number: number | null; sessions: number | null; price: number | null; used: number; unpaid: number;
};

export type InvoiceRow = {
  id: string; number: string; amount: number; issued_on: string; due_on: string; paid_on: string | null; voided_at: string | null;
  learner: { id: string; name: string; guardian_name: string; guardian_phone: string | null };
  term: { number: number; sessions: number };
};
export const invoiceFields = "id,number,amount,issued_on,due_on,paid_on,voided_at,learner:learners(id,name,guardian_name,guardian_phone),term:learner_terms(number,sessions)";

export async function activeTutors() {
  const { data, error } = await service().from("tutors").select("id,name,subjects").eq("active", true).order("name")
    .returns<{ id: string; name: string; subjects: string }[]>();
  if (error) throw error;
  return data;
}
