import type { JWK } from '@supabase/supabase-js';

type Jwks = { keys: JWK[] };

const TTL_MS = 10 * 60 * 1000;
let cached: { jwks: Jwks; expiresAt: number } | null = null;
let inflight: Promise<Jwks> | null = null;

/**
 * Module-level JWKS cache shared across requests on the same runtime instance.
 * Without this, each per-request createServerClient() starts with an empty
 * instance cache and refetches /.well-known/jwks.json over the network.
 */
export async function getJwks(): Promise<Jwks> {
  const now = Date.now();
  if (cached && cached.expiresAt > now) return cached.jwks;
  if (inflight) return inflight;

  const base = process.env.SUPABASE_URL;
  if (!base) return { keys: [] };

  inflight = fetch(`${base}/auth/v1/.well-known/jwks.json`, {
    headers: process.env.SUPABASE_PUBLISHABLE_KEY
      ? { apikey: process.env.SUPABASE_PUBLISHABLE_KEY }
      : undefined,
    cache: 'no-store',
  })
    .then(async (res) => {
      if (!res.ok) return { keys: [] };
      const body = (await res.json()) as Partial<Jwks>;
      const keys = Array.isArray(body.keys) ? body.keys : [];
      const jwks: Jwks = { keys };
      if (keys.length > 0) {
        cached = { jwks, expiresAt: Date.now() + TTL_MS };
      }
      return jwks;
    })
    .catch(() => ({ keys: [] }))
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
