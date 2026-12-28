import 'server-only';
import { cache } from 'react';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

export const session = cache(async () => {
  const store = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try { for (const { name, value, options } of values) store.set(name, value, options); }
        catch { /* Server Components cannot write cookies; proxy refreshes first. */ }
      },
    },
  });
});

const TIMEOUT_MS = 12_000;

/**
 * A stuck database should end in an error page the user can retry, not in endless loading.
 * The client repeats failed reads by itself, but never an AbortError, so a timeout is final and a brief hiccup is not.
 */
const boundedFetch: typeof fetch = async (input, init) => {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
  } catch (error) {
    if (limit.aborted) throw new DOMException("Database timeout", "AbortError");
    throw error;
  }
};

let serviceClient: SupabaseClient | null = null;

export function service() {
  if (!serviceClient) {
    serviceClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: boundedFetch },
    });
  }
  return serviceClient;
}
