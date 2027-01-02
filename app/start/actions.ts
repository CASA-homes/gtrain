'use server';
import { cookies } from 'next/headers';
import { LEAGUE_COOKIE } from '@/lib/league';
import { createClient } from '@/lib/supabase/server';

export interface LeagueRules {
  clubs: number; rounds: number; keepers: number; list_size: number; lineup: { DEF: number; MID: number; RUC: number; FWD: number };
  start_kt: number; keeper_cap: number; season_cap: number; deficit_max: number; home_grown_pct: number;
  draft_r1: number; draft_r2: number; draft_r3: number; draft_r4: number; draft_rest: number; rookie_pct: number;
  /** When the national draft starts (ISO). Contracts lock at this moment. */
  draft_at?: string;
}
export interface NewLeague { name: string; club: string; coach: string; names: string[]; rules: LeagueRules; /** stock market, term deposits and club loans */ extras: boolean }
type Res = { ok: true; leagueId: number; code: string } | { ok: false; error: string };

/** Create the league, name its clubs, and point this browser at it. */
export async function createLeague(n: NewLeague): Promise<Res> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: 'Your sign-in has expired. Log in again.' };
  const { data, error } = await supabase.rpc('create_league', { p_name: n.name, p_club: n.club, p_coach: n.coach, p_rules: n.rules });
  if (error) return { ok: false, error: error.message };
  const r = data as { league_id: number; join_code: string };
  const names = [n.club, ...n.names.slice(1)].map((x) => x.trim());
  if (names.slice(1).some(Boolean)) await supabase.rpc('rename_clubs', { p_league: r.league_id, p_names: names });
  (await cookies()).set(LEAGUE_COOKIE, String(r.league_id), { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  // New leagues are made with the extra finances on, so only switching them off needs saving. A fresh client, so the
  // request carries the new league. If it fails the league still stands and the commish can switch it in settings.
  if (!n.extras) {
    const sb = await createClient();
    const { data: k } = await sb.from('kc_settings').select('topup_kt, payout').eq('league_id', r.league_id).maybeSingle();
    if (k) await sb.rpc('kc_set_economy', { p_shares_open: false, p_topup: k.topup_kt ?? 0, p_payout: k.payout });
  }
  return { ok: true, leagueId: r.league_id, code: r.join_code };
}
