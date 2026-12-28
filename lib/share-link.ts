import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { service } from "./supabase";

const TOKEN = /^[\w-]{43}$/;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Null for anything that cannot be a token, so junk never reaches the database. */
export const tokenHash = (token: string) => (TOKEN.test(token) ? hash(token) : null);

/**
 * A tutor's link opens all of their lessons; a parent's link opens one child's recap and retires the previous one.
 * The token exists only in the returned URL; the database keeps its hash.
 */
export async function createShareLink(target: { tutor: string } | { learner: string }) {
  const token = randomBytes(32).toString("base64url");
  const [path, ids] = "tutor" in target
    ? ["laporan", { p_tutor: target.tutor, p_learner: null }]
    : ["rekap", { p_tutor: null, p_learner: target.learner }];
  const { data, error } = await service().rpc("create_share_link", { p_hash: hash(token), ...ids });
  if (error) throw error;
  return { url: new URL(`/${path}/${token}`, process.env.SITE_URL).href, expiresAt: data as string };
}
