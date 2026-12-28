import 'server-only';
import { cache } from 'react';
import { requireAdmin } from './auth';
import { service } from './supabase';

type PhaseState = 'running' | 'done' | null;
export type Student = {
  id: string;
  name: string;
  /** Empty for a student who only uses a personal link. */
  email: string;
  selected: boolean;
  awal: PhaseState;
  akhir: PhaseState;
  completed: number;
  latest: number | null;
};

export const loadStudents = cache(async (cycleId?: string): Promise<Student[]> => {
  await requireAdmin();
  const { data, error } = await service().rpc('grow_students', { p_cycle: cycleId ?? null });
  if (error) throw new Error('Data murid tidak dapat dimuat.');
  return data;
});
