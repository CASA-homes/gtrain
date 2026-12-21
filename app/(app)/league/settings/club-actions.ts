'use server';
// Add or remove a club before the draft starts (supabase/migrations/0125: league_add_club, league_remove_club).
import { revalidatePath } from 'next/cache';
import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Result } from '@/app/(app)/contracts/actions';

async function run(fn: string, args: Record<string, unknown>, done: (data: unknown) => string): Promise<Result> {
  if (!(await getMe())?.is_commish) return { ok: false, message: 'Only the commish can change the clubs.' };
  const { data, error } = await (await createClient()).rpc(fn, args);
  if (error) return { ok: false, message: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath('/', 'layout');
  return { ok: true, message: done(data) };
}
export async function addClub(name: string) {
  const n = name.trim();
  if (!n) return { ok: false, message: 'Give the new club a name.' } as Result;
  return run('league_add_club', { p_name: n }, () => `${n} added, with its own draft picks and starting bank. Send the invite link so a coach can take it.`);
}
export async function removeClub(team: number) {
  return run('league_remove_club', { p_team: team }, (name) => `${name} removed. Draft picks renumbered.`);
}
