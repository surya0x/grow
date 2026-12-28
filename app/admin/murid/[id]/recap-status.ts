import type { RecapContent } from "@/components/recap-body";
import { shortDay } from "@/lib/les";

/** `draft` is what would be sent now; `approved` is what parents can already read. */
export type RecapState = { draft: RecapContent; version: string; approved: RecapContent | null; approved_at: string | null };

export function recapStatus({ draft, approved, approved_at }: RecapState) {
  const day = approved_at && shortDay(approved_at);
  if (!approved) return { pending: true, label: "Belum disetujui", detail: "Orang tua belum bisa melihat laporan dan nilai sampai rekap ini disetujui." };
  if (JSON.stringify(draft) !== JSON.stringify(approved)) {
    return { pending: true, label: "Ada perubahan", detail: `Orang tua masih melihat versi yang disetujui ${day}.` };
  }
  return { pending: false, label: "Sudah disetujui", detail: `Orang tua melihat versi yang disetujui ${day}.` };
}
