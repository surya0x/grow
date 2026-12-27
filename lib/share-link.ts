import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { service } from "./supabase";

const TOKEN = /^[\w-]{43}$/;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Null for anything that cannot be a token, so junk never reaches the database. */
export const tokenHash = (token: string) => (TOKEN.test(token) ? hash(token) : null);

/**
 * Creates a link and retires the previous one for the same lesson or student.
 * The token exists only in the returned URL; the database keeps its hash.
 */
export async function createShareLink(target: { lesson: string } | { learner: string }) {
  const token = randomBytes(32).toString("base64url");
  const [path, ids] = "lesson" in target
    ? ["laporan", { p_lesson: target.lesson, p_learner: null }]
    : ["rekap", { p_lesson: null, p_learner: target.learner }];
  const { data, error } = await service().rpc("create_share_link", { p_hash: hash(token), ...ids });
  if (error) throw error;
  return { url: new URL(`/${path}/${token}`, process.env.SITE_URL).href, expiresAt: data as string };
}
