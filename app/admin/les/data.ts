import "server-only";
import { cache } from "react";
import type { Attendance, LessonStatus } from "@/lib/les";
import { service } from "@/lib/supabase";

export type LessonRow = {
  id: string; subject: string; mode: "offline" | "online"; place: string; meeting_url: string | null;
  starts_at: string; ends_at: string; status: LessonStatus; topic: string | null; reported_via: "link" | "admin" | null;
  tutor_fee: number | null; payroll_id: string | null; series_id: string | null;
  tutor: { id: string; name: string; phone: string | null };
  lesson_learners: {
    attendance: Attendance | null; good: string; practice: string; homework: string;
    learner: { id: string; name: string; guardian_name: string; guardian_phone: string | null };
  }[];
};

export const lessonFields = "id,subject,mode,place,meeting_url,starts_at,ends_at,status,topic,reported_via,tutor_fee,payroll_id,series_id," +
  "tutor:tutors(id,name,phone),lesson_learners(attendance,good,practice,homework,learner:learners(id,name,guardian_name,guardian_phone))";

export const classNames = (lesson: LessonRow) => lesson.lesson_learners.map(({ learner }) => learner.name).join(", ");

export type LearnerOverview = {
  id: string; user_id: string | null; name: string; level: string; guardian_name: string; guardian_phone: string | null; active: boolean;
  term_number: number | null; sessions: number | null; price: number | null; used: number; unpaid: number;
};

export type InvoiceRow = {
  id: string; number: string; amount: number; issued_on: string; due_on: string; paid_on: string | null; voided_at: string | null; sent_at: string | null;
  learner: { id: string; name: string; guardian_name: string; guardian_phone: string | null };
  term: { number: number; sessions: number };
};
export const invoiceFields = "id,number,amount,issued_on,due_on,paid_on,voided_at,sent_at,learner:learners(id,name,guardian_name,guardian_phone),term:learner_terms(number,sessions)";

export async function learnerOverviews() {
  const { data, error } = await service().from("learner_overview").select("*").order("name").returns<LearnerOverview[]>();
  if (error) throw error;
  return data;
}

export async function pendingRecaps() {
  const { data, error } = await service().rpc("recaps_pending");
  if (error) throw error;
  return data as { id: string; name: string; approved_at: string | null }[];
}

export type ActiveTutor = { id: string; name: string; subjects: string };
export const activeTutors = cache(async () => {
  const { data, error } = await service().from("tutors").select("id,name,subjects").eq("active", true).order("name").returns<ActiveTutor[]>();
  if (error) throw error;
  return data;
});

/** With a single tutor, usually the owner, there is nobody to ask for reports or to pay. */
export const soloTutor = async () => (await activeTutors()).length === 1;

export type ActiveLearner = { id: string; name: string; level: string };
export async function activeLearners() {
  const { data, error } = await service().from("learners").select("id,name,level").eq("active", true).order("name").returns<ActiveLearner[]>();
  if (error) throw error;
  return data;
}
