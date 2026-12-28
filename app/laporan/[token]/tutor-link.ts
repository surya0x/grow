import "server-only";
import { tokenHash } from "@/lib/share-link";
import { service } from "@/lib/supabase";

export type TutorHome = {
  name: string;
  waiting: { id: string; subject: string; starts_at: string; ends_at: string; learners: { id: string; name: string; focus: string[] }[] }[];
  upcoming: { id: string; subject: string; starts_at: string; ends_at: string; place: string; meeting_url: string | null; learners: string[] }[];
  sent: { id: string; subject: string; starts_at: string; topic: string }[];
};

/** Null when the link was never valid, was switched off or has expired. */
export async function readTutorLink(token: string) {
  const hash = tokenHash(token);
  if (!hash) return null;
  const { data, error } = await service().rpc("read_tutor_link", { p_hash: hash });
  if (error) throw new Error("Tautan tidak dapat dibuka.");
  return data as TutorHome | null;
}
