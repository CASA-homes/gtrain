'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { LEAGUE_COOKIE } from '@/lib/league';
import { createClient } from '@/lib/supabase/server';

type Start = { ok: true; leagueId: number; teamId: number } | { ok: false; error: string };

/** Your demo league (built fresh the first time), and point this browser at it. */
export async function startDemo(): Promise<Start> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: 'Couldn’t start a session. Refresh and try again.' };
  const { data, error } = await supabase.rpc('demo_start');
  if (error) return { ok: false, error: error.message };
  const r = data as { league_id: number; team_id: number };
  (await cookies()).set(LEAGUE_COOKIE, String(r.league_id), { path: '/', maxAge: 60 * 60 * 24 * 7, sameSite: 'lax' });
  return { ok: true, leagueId: r.league_id, teamId: r.team_id };
}

/** A tutorial step in the demo league: sell (a rival pays your clause), let_go, decide (bots answer your bid), or a step name. */
export async function demoStep(action: 'sell' | 'let_go' | 'decide' | 'welcome' | 'buy' | 'explore' | 'done' | `seen:${string}`): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('demo_action', { p_action: action });
  revalidatePath('/', 'layout');
  return error ? { ok: false, error: error.message } : { ok: true };
}
