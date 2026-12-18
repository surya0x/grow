import { validAttemptId } from "@/app/murid/tryout/exam-data";
import {
  buildAdminAttemptReport, buildAdminGroupReport, pdfFilenameSlug,
} from "@/lib/admin-report";
import { requireAdmin } from "@/lib/auth";
import {
  analyzeOutcomes, compareCycle, comparisonChange, countStatuses, PHASE_LABELS, score,
  type CyclePhase, type OutcomeSample, type ResultItem,
} from "@/lib/results";
import { loadStudents } from "@/lib/students";
import { service } from "@/lib/supabase";
import { currentMonth, isMonth, monthLabel, subjects } from "../../jadwal/dates";

type CycleRow = { id: string; name: string; report_month: string; subject: string };
type MemberRow = { cycle_id: string; user_id: string };
type AttemptRow = {
  id: string;
  user_id: string;
  cycle_id: string | null;
  phase: CyclePhase | null;
  title: string;
  subject: string;
  started_at: string;
  finished_at: string | null;
  finish_reason: "manual" | "expired" | null;
  correct_count: number | null;
  question_count: number;
  result?: ResultItem[] | null;
};
type OutcomeRow = {
  id: string;
  user_id: string;
  cycle_id: string | null;
  phase: CyclePhase | null;
  title: string;
  subject: string;
  finished_at: string;
  result: ResultItem[];
};
type Progress = {
  paired: number;
  awal_only: number;
  akhir_only: number;
  neither: number;
};

function pdfResponse(bytes: Uint8Array, filename: string, inline: boolean) {
  const disposition = inline ? "inline" : "attachment";
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${filename}"`,
      "X-Robots-Tag": "noindex",
    },
  });
}

function formatAttemptCell(attempt?: AttemptRow, outcome?: OutcomeRow): string {
  if (!attempt) return "Belum mulai";
  if (!attempt.finished_at) return "Berlangsung";
  const counts = outcome ? countStatuses(outcome.result) : null;
  if (counts && !counts.hasAnswered) return "0 / 100 (Kosong)";
  const points = score({ correct: attempt.correct_count ?? 0, total: attempt.question_count });
  return `${points} / 100 (${attempt.correct_count ?? 0}/${attempt.question_count})`;
}

export async function GET(request: Request) {
  await requireAdmin();
  const url = new URL(request.url);
  const inline = url.searchParams.get("mode") === "cetak";
  const attemptId = url.searchParams.get("hasil");
  const db = service();

  // 1) Per-student attempt PDF
  if (attemptId) {
    if (!validAttemptId(attemptId)) {
      return new Response("ID hasil tidak valid.", { status: 400, headers: { "Cache-Control": "private, no-store" } });
    }
    const [attemptRes, students] = await Promise.all([
      db.from("attempts")
        .select("id, user_id, cycle_id, phase, title, subject, started_at, finished_at, finish_reason, correct_count, question_count, result")
        .eq("id", attemptId)
        .not("finished_at", "is", null)
        .maybeSingle<AttemptRow>(),
      loadStudents(),
    ]);
    if (attemptRes.error) throw attemptRes.error;
    const attempt = attemptRes.data;
    if (!attempt || !attempt.finished_at) {
      return new Response("Hasil tidak ditemukan.", { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }

    const [cycleRes, otherRes] = await Promise.all([
      attempt.cycle_id
        ? db.from("cycles").select("id, name, report_month, subject").eq("id", attempt.cycle_id).maybeSingle<CycleRow>()
        : null,
      attempt.cycle_id && attempt.phase
        ? db.from("attempt_outcomes")
            .select("id, user_id, cycle_id, phase, title, subject, finished_at, result")
            .eq("user_id", attempt.user_id)
            .eq("cycle_id", attempt.cycle_id)
            .eq("phase", attempt.phase === "awal" ? "akhir" : "awal")
            .not("finished_at", "is", null)
            .maybeSingle<OutcomeRow>()
        : null,
    ]);
    if (cycleRes?.error) throw cycleRes.error;
    if (otherRes?.error) throw otherRes.error;

    const student = students.find((s) => s.id === attempt.user_id);
    const items: ResultItem[] = Array.isArray(attempt.result)
      ? attempt.result.map((item, idx) => ({
          topic: item.topic,
          status: item.status,
          type: item.type,
          number: item.number ?? idx + 1,
        }))
      : [];
    const other = otherRes?.data ?? null;
    const comparison = attempt.cycle_id && attempt.phase
      ? attempt.phase === "awal"
        ? compareCycle(items, other?.result)
        : compareCycle(other?.result, items)
      : null;

    const studentName = student?.name ?? "Murid";
    const bytes = await buildAdminAttemptReport({
      studentName,
      studentEmail: student?.email,
      cycleName: cycleRes?.data?.name,
      attempt: {
        id: attempt.id,
        user_id: attempt.user_id,
        title: attempt.title,
        subject: attempt.subject,
        phase: attempt.phase,
        started_at: attempt.started_at,
        finished_at: attempt.finished_at,
        finish_reason: attempt.finish_reason,
        result: items,
      },
      comparison,
    });

    const phaseSlug = attempt.phase ? `-${attempt.phase}` : "";
    const filename = `hasil-tryout-${pdfFilenameSlug(studentName, "murid")}${phaseSlug}.pdf`;
    return pdfResponse(bytes, filename, inline);
  }

  // 2) Group / overall results PDF for selected month, subject, and phase filter
  const monthParam = url.searchParams.get("bulan") ?? undefined;
  const mapelParam = url.searchParams.get("mapel") ?? undefined;
  const tahapParam = url.searchParams.get("tahap");
  const month = isMonth(monthParam) ? monthParam : currentMonth();
  const subject = subjects.find((value) => value === mapelParam) ?? subjects[0];
  const tahap: "semua" | CyclePhase = tahapParam === "awal" || tahapParam === "akhir" ? tahapParam : "semua";
  const reportDate = `${month}-01`;

  const [progressRes, cyclesRes, membersRes, students] = await Promise.all([
    db.rpc("grow_cycle_progress", { p_month: reportDate, p_subject: subject }),
    db.from("cycles")
      .select("id, name, report_month, subject")
      .eq("report_month", reportDate)
      .eq("subject", subject)
      .order("awal_open")
      .returns<CycleRow[]>(),
    db.from("cycle_members")
      .select("cycle_id, user_id")
      .eq("report_month", reportDate)
      .eq("subject", subject)
      .returns<MemberRow[]>(),
    loadStudents(),
  ]);
  if (cyclesRes.error) throw cyclesRes.error;
  if (membersRes.error) throw membersRes.error;

  const cycleIds = cyclesRes.data.map((c) => c.id);
  const [attemptsRes, outcomesRes] = cycleIds.length > 0
    ? await Promise.all([
        db.from("attempts")
          .select("id, user_id, cycle_id, phase, title, subject, started_at, finished_at, finish_reason, correct_count, question_count")
          .in("cycle_id", cycleIds)
          .returns<AttemptRow[]>(),
        db.from("admin_attempt_summaries")
          .select("id, user_id, cycle_id, phase, title, subject, finished_at, result")
          .in("cycle_id", cycleIds)
          .returns<OutcomeRow[]>(),
      ])
    : [{ data: [] as AttemptRow[], error: null }, { data: [] as OutcomeRow[], error: null }];
  if (attemptsRes.error) throw attemptsRes.error;
  if (outcomesRes.error) throw outcomesRes.error;

  const cycleById = new Map(cyclesRes.data.map((c) => [c.id, c]));
  const studentById = new Map(students.map((s) => [s.id, s]));
  const outcomeById = new Map(outcomesRes.data.map((o) => [o.id, o]));
  const attemptMap = new Map<string, AttemptRow>();
  for (const attempt of attemptsRes.data) {
    if (attempt.cycle_id && attempt.phase) {
      attemptMap.set(`${attempt.cycle_id}:${attempt.user_id}:${attempt.phase}`, attempt);
    }
  }

  const rows: {
    name: string;
    cycleName: string;
    awal?: AttemptRow;
    akhir?: AttemptRow;
    awalOutcome?: OutcomeRow;
    akhirOutcome?: OutcomeRow;
  }[] = [];
  for (const member of membersRes.data) {
    const cycle = cycleById.get(member.cycle_id);
    if (!cycle) continue;
    const key = `${member.cycle_id}:${member.user_id}`;
    const student = studentById.get(member.user_id);
    const awal = attemptMap.get(`${key}:awal`);
    const akhir = attemptMap.get(`${key}:akhir`);
    rows.push({
      name: student?.name ?? "Murid",
      cycleName: cycle.name,
      awal,
      akhir,
      awalOutcome: awal ? outcomeById.get(awal.id) : undefined,
      akhirOutcome: akhir ? outcomeById.get(akhir.id) : undefined,
    });
  }
  rows.sort((a, b) => {
    const aDone = Number(Boolean(a.awal?.finished_at)) + Number(Boolean(a.akhir?.finished_at));
    const bDone = Number(Boolean(b.awal?.finished_at)) + Number(Boolean(b.akhir?.finished_at));
    return bDone - aDone || a.name.localeCompare(b.name, "id");
  });

  const visibleRows = rows.filter((row) => {
    if (tahap === "awal") return Boolean(row.awal);
    if (tahap === "akhir") return Boolean(row.akhir);
    return true;
  });

  const finishedSamples: OutcomeSample[] = attemptsRes.data
    .filter((a) => Boolean(a.finished_at) && (tahap === "semua" || a.phase === tahap))
    .map((a) => ({
      id: a.id,
      user_id: a.user_id,
      title: a.title,
      subject: a.subject,
      phase: a.phase,
      started_at: a.started_at,
      finished_at: a.finished_at!,
      finish_reason: a.finish_reason,
      result: (outcomeById.get(a.id)?.result ?? []).map((item, idx) => ({
        topic: item.topic,
        status: item.status,
        type: item.type,
        number: item.number ?? idx + 1,
      })),
    }));

  const mLabel = monthLabel(month);
  const phaseLabel = tahap === "semua" ? "Keseluruhan (Awal & Akhir)" : PHASE_LABELS[tahap];
  const scopeTitle = tahap === "semua" ? `${subject} · ${mLabel}` : `${PHASE_LABELS[tahap]} ${subject} · ${mLabel}`;
  const analysis = analyzeOutcomes(finishedSamples, scopeTitle);
  const progress = (progressRes.data as Progress | null) ?? { paired: 0, awal_only: 0, akhir_only: 0, neither: 0 };

  const bytes = await buildAdminGroupReport({
    subject,
    monthLabel: mLabel,
    phaseLabel,
    participation: {
      totalRegistered: rows.length,
      paired: progress.paired,
      awalOnly: progress.awal_only,
      akhirOnly: progress.akhir_only,
      neither: progress.neither,
    },
    analysis,
    studentRows: visibleRows.map((row) => {
      const comp = compareCycle(row.awalOutcome?.result, row.akhirOutcome?.result);
      return {
        name: row.name,
        cycleName: row.cycleName,
        awalLabel: formatAttemptCell(row.awal, row.awalOutcome),
        akhirLabel: formatAttemptCell(row.akhir, row.akhirOutcome),
        changeLabel: comp.change === null ? "-" : comparisonChange(comp.change),
      };
    }),
  });

  const filename = `laporan-hasil-${pdfFilenameSlug(subject, "tryout")}-${month}${tahap === "semua" ? "" : `-${tahap}`}.pdf`;
  return pdfResponse(bytes, filename, inline);
}
