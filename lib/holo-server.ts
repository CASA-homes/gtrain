import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getPlan, isSiteAdmin } from '@/lib/plan';

const SEASON = 2027;
const short = (n: string) => { const w = n.split(' '); return w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : n; };

/** This round's holo players for the signed-in coach's league: full and short names → AFL club. Empty on Standard.
 *  Between seasons there's no round to go on, so site admins see a preview from the last home-and-away round of 2026. */
export const getHoloWeek = cache(async (): Promise<{ map: Record<string, string>; round: number | null; preview: boolean }> => {
  const plan = await getPlan();
  if (!plan.isPro) return { map: {}, round: null, preview: false };
  const supabase = await createClient();
  let { data } = await supabase.rpc('holo_week', { p_season: SEASON });
  let preview = false;
  if (!data?.length && (await isSiteAdmin())) { ({ data } = await supabase.rpc('holo_week', { p_season: SEASON - 1, p_round: 24 })); preview = true; }
  const rows = (data ?? []) as { full_name: string; afl_club: string; round: number }[];
  const map: Record<string, string> = {};
  for (const r of rows) { map[r.full_name] = r.afl_club; map[short(r.full_name)] = r.afl_club; }
  return { map, round: rows[0]?.round ?? null, preview };
});
