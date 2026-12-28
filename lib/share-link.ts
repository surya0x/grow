import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { service } from "./supabase";

const TOKEN = /^[\w-]{43}$/;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Null for anything that cannot be a token, so junk never reaches the database. */
export const tokenHash = (token: string) => (TOKEN.test(token) ? hash(token) : null);

const linkFor = (path: string, token: string) => new URL(`/${path}/${token}`, process.env.SITE_URL).href;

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
  return { url: linkFor(path, token), expiresAt: data as string };
}

/** The account a learner's tryouts belong to. Without one, creates a placeholder nobody can sign in to. */
export async function ensureTryoutAccount(learner: string): Promise<string> {
  const db = service();
  const find = async () => {
    const { data, error } = await db.rpc("tryout_account", { p_learner: learner })
      .maybeSingle<{ name: string; email: string; user_id: string | null; placeholder: string | null }>();
    if (error) throw error;
    if (!data) throw new Error("Learner unavailable");
    return data;
  };
  const found = await find();
  if (found.user_id) return found.user_id;
  let account = found.placeholder;
  if (!account) {
    const { data, error } = await db.auth.admin.createUser({ email: found.email, email_confirm: true, user_metadata: { full_name: found.name } });
    // Someone else may have created it a moment ago.
    account = data.user?.id ?? (await find()).placeholder;
    if (!account) throw error;
  }
  const { error } = await db.rpc("link_learner_account", { p_learner: learner, p_user: account });
  if (!error) return account;
  const { user_id } = await find();
  if (user_id) return user_id;
  throw error;
}

/** A student's link signs them in for tryouts. Earlier links keep working, so nobody is cut off mid-exam. */
export async function createStudentLink(learner: string) {
  await ensureTryoutAccount(learner);
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await service().rpc("create_student_link", { p_hash: hash(token), p_learner: learner });
  if (error) throw error;
  return { url: linkFor("tryout", token), expiresAt: data as string };
}

export type StudentLink = { user: string; name: string; approved: string[] };

/** Null when the link was never valid, was switched off or has expired. */
export async function readStudentLink(token: string) {
  const digest = tokenHash(token);
  if (!digest) return null;
  const { data, error } = await service().rpc("read_student_link", { p_hash: digest });
  if (error) throw new Error("Tautan tidak dapat dibuka.");
  return data as StudentLink | null;
}
