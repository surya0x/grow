import { canSeeResult, requireStudent } from "@/lib/auth";
import { buildReport } from "@/lib/report";
import { loadResult } from "@/lib/result-store";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStudent();
  const { id } = await params;
  const result = await loadResult(user.id, id);
  const headers = { "Cache-Control": "private, no-store" };
  if (!result || !canSeeResult(user, result.attempt.id)) return new Response("Hasil tidak ditemukan.", { status: 404, headers });
  const { attempt } = result;
  const comparison = result.other && !canSeeResult(user, result.other) ? null : result.comparison;

  const report = await buildReport(attempt, comparison);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(report);
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="hasil-tryout-${attempt.id}.pdf"`,
    },
  });
}
