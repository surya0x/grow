import { service } from '@/lib/supabase';
import { validAttemptId } from '@/app/murid/tryout/exam-data';
import { compareCycle, type CompletedResult } from './results';

/** `other` is the attempt of the other phase that the comparison draws on. */
export async function loadResult(userId: string, id: string) {
  if (!validAttemptId(id)) return null;

  const db = service();
  const expiry = await db.rpc('finish_expired', { p_user: userId });
  if (expiry.error) throw expiry.error;

  const { data, error } = await db.from('attempt_outcomes')
    .select('id, title, subject, finished_at, result, cycle_id, phase')
    .eq('id', id)
    .eq('user_id', userId)
    .not('finished_at', 'is', null)
    .maybeSingle<CompletedResult & { cycle_id: string | null }>();
  if (error) throw error;
  if (!data) return null;
  if (!data.cycle_id || !data.phase) return { attempt: data, comparison: null, other: null };

  const other = await db.from('attempt_outcomes')
    .select('id, result')
    .eq('user_id', userId)
    .eq('cycle_id', data.cycle_id)
    .eq('phase', data.phase === 'awal' ? 'akhir' : 'awal')
    .not('finished_at', 'is', null)
    .maybeSingle<Pick<CompletedResult, 'id' | 'result'>>();
  if (other.error) throw other.error;

  const comparison = data.phase === 'awal'
    ? compareCycle(data.result, other.data?.result)
    : compareCycle(other.data?.result, data.result);
  return { attempt: data, comparison, other: other.data?.id ?? null };
}
