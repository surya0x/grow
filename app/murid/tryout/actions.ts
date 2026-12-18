"use server";

import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { service } from "@/lib/supabase";
import { validAttemptId } from "./exam-data";

export async function startCycleAttempt(formData: FormData) {
  const user = await requireStudent();
  const cycleId = formData.get("cycleId");
  const phase = formData.get("phase");
  if (typeof cycleId !== "string" || !validAttemptId(cycleId) || (phase !== "awal" && phase !== "akhir")) notFound();

  const { data, error } = await service().rpc("start_grow_cycle_attempt", {
    p_user: user.id,
    p_cycle: cycleId,
    p_phase: phase,
  });
  if (error) {
    if (["P0002", "22023"].includes(error.code)) redirect("/murid?tryout=jadwal");
    throw new Error("Tryout tidak dapat dimulai.");
  }
  if (!data) notFound();
  redirect(`/murid/tryout/${data}`);
}

export async function saveAnswer(id: string, number: number, value: number[], flagged: boolean) {
  const user = await requireStudent();
  if (!validAttemptId(id) || !Number.isInteger(number) || number < 1 ||
      !Array.isArray(value) || !value.every((choice) => Number.isInteger(choice) && choice >= -1) ||
      typeof flagged !== "boolean") return false;
  const { data, error } = await service().rpc("save_answer", {
    p_user: user.id,
    p_attempt: id,
    p_number: number,
    p_value: value,
    p_flagged: flagged,
  });
  if (error) throw new Error("Jawaban tidak dapat disimpan.");
  return data === true;
}

export async function finishAttempt(id: string) {
  const user = await requireStudent();
  if (!validAttemptId(id)) notFound();
  const { data, error } = await service().rpc("finish_attempt", {
    p_user: user.id,
    p_attempt: id,
  });
  if (error) throw new Error("Tryout tidak dapat dikumpulkan.");
  if (!data) notFound();
  redirect(`/murid/hasil/${id}`);
}

export async function finishExpiredAttempt(id: string) {
  const user = await requireStudent();
  if (!validAttemptId(id)) notFound();
  const { data, error } = await service().rpc("read_exam", { p_user: user.id, p_attempt: id });
  if (error) throw new Error("Status tryout tidak dapat dibaca.");
  if (!data) notFound();
  if (data.finished_at) redirect(`/murid/hasil/${id}`);
}
