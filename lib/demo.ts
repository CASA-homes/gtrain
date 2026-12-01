// Demo leagues: a private copy of a league two seasons in, built for each visitor by demo_start() and cleared after 24h.
// The guide tours each main page, then sets a small job on it: sign a free agent and extend a star (clubhouse), a
// release-clause sale and buy (Trademarket), a trade offer to review (trade desk), a Cup side to finish (Matchday).
import { createClient } from '@/lib/supabase/server';

export interface DemoSettings {
  expires: string; step: 'welcome' | 'sale' | 'buy' | 'explore' | 'done'; bots: number[]; seen?: string[];
  sell?: { cid: number; pid: number; price: number; buyer: number } | null;
  target?: { cid: number; pid: number; price: number; seller: number } | null;
  sign?: { pid: number } | null; extend?: { pid: number } | null; desk?: string | null; cup?: { round: number; util: number | null } | null;
}
export interface DemoGuideData {
  step: DemoSettings['step']; expires: string; teamId: number; bank: number; seen: string[];
  share: { name: string; qty: number; cost: number; now: number } | null;
  sell: { name: string; buyer: string; price: number; net: number; retain: number } | null;
  target: { cid: number; name: string; seller: string; price: number; mine: boolean; pendingUntil: string | null } | null;
  sign: { name: string; form: number | null; avg: number | null; done: boolean } | null;
  extend: { name: string; avg: number | null; done: boolean } | null;
  trade: { id: string; from: string; status: string; gets: string[]; gives: string[] } | null;
  cup: { util: string | null; done: boolean } | null;
}

export async function getDemoGuide(teamId: number, demo: DemoSettings): Promise<DemoGuideData> {
  const supabase = await createClient();
  const ids = [demo.sell?.pid, demo.target?.pid, demo.sign?.pid, demo.extend?.pid, demo.cup?.util].filter((x): x is number => !!x);
  const none = Promise.resolve({ data: null });
  const [{ data: bank }, { data: players }, { data: teams }, { data: tgt }, { data: claim }, { data: sh }, { data: seasons }, { data: signed }, { data: ext }, { data: desk }, { data: items }, { data: cupl }] = await Promise.all([
    supabase.rpc('kc_bank', { t: teamId }),
    ids.length ? supabase.from('players').select('id, name').in('id', ids) : Promise.resolve({ data: [] as { id: number; name: string }[] }),
    supabase.from('teams').select('id, name, short_code'),
    demo.target ? supabase.from('kc_contracts').select('team_id').eq('id', demo.target.cid).maybeSingle() : none,
    demo.target ? supabase.from('kc_claims').select('status, expires_at').eq('contract_id', demo.target.cid).eq('buyer_team', teamId).order('id', { ascending: false }).limit(1).maybeSingle() : none,
    supabase.from('kc_shares').select('player_id, qty, cost_kt, players(name)').eq('team_id', teamId).order('cost_kt', { ascending: false }).limit(1).maybeSingle(),
    ids.length ? supabase.from('player_seasons').select('player_id, average, last5').eq('season', 2026).in('player_id', ids) : Promise.resolve({ data: [] }),
    demo.sign ? supabase.from('kc_contracts').select('id').eq('player_id', demo.sign.pid).eq('team_id', teamId).in('status', ['active', 'pending']).limit(1).maybeSingle() : none,
    demo.extend ? supabase.from('kc_contracts').select('id').eq('player_id', demo.extend.pid).eq('team_id', teamId).eq('status', 'pending').limit(1).maybeSingle() : none,
    demo.desk ? supabase.from('desks').select('id, status, team_id').eq('id', demo.desk).maybeSingle() : none,
    demo.desk ? supabase.from('desk_items').select('from_team_id, to_team_id, player_id, pick_id, kt, players(name), picks(year, round)').eq('desk_id', demo.desk) : Promise.resolve({ data: [] }),
    demo.cup ? supabase.from('cup_lineups').select('lineup').eq('season', 2027).eq('cup_round', demo.cup.round).eq('team_id', teamId).maybeSingle() : none,
  ]);
  const pname = (id?: number | null) => (players ?? []).find((p) => p.id === id)?.name ?? 'your player';
  const tname = (id?: number | null) => (teams ?? []).find((t) => t.id === id)?.name ?? 'a rival club';
  const season = (id?: number | null) => ((seasons ?? []) as { player_id: number; average: number | null; last5: (number | null)[] | null }[]).find((s) => s.player_id === id);
  const form = (id?: number | null) => { const l = (season(id)?.last5 ?? []).filter((x): x is number => x != null); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : null; };
  const avg = (id?: number | null) => { const a = season(id)?.average; return a != null ? Math.round(Number(a) * 10) / 10 : null; };
  const mine = (tgt as { team_id?: number } | null)?.team_id === teamId;
  const c = claim as { status?: string; expires_at?: string } | null;
  const s0 = sh as { player_id: number; qty: number; cost_kt: number; players: { name: string } | null } | null;
  const nowPx = s0 ? Number((await supabase.from('kc_rate_cache').select('rate_k').eq('player_id', s0.player_id).maybeSingle()).data?.rate_k ?? 0) : 0;
  type Item = { from_team_id: number; to_team_id: number; player_id: number | null; pick_id: number | null; kt: number | null; players: { name: string } | null; picks: { year: number; round: number } | null };
  const label = (i: Item) => i.player_id ? i.players?.name ?? 'a player' : i.pick_id ? `${i.picks?.year ?? ''} round ${i.picks?.round ?? ''} pick` : `${i.kt} KT`;
  const its = (items ?? []) as unknown as Item[];
  const dk = desk as { id: string; status: string; team_id: number } | null;
  const lu = (cupl as { lineup?: Record<string, number[]> } | null)?.lineup;
  let step = demo.step;
  // The buy went through (the bot let him go, or the minute ran out): move on.
  if (step === 'buy' && mine) step = 'explore';
  return {
    step, expires: demo.expires, teamId, bank: typeof bank === 'number' ? bank : Number(bank ?? 0), seen: demo.seen ?? [],
    share: s0 ? { name: s0.players?.name ?? 'a player', qty: s0.qty, cost: s0.cost_kt, now: nowPx * s0.qty } : null,
    sell: demo.sell ? { name: pname(demo.sell.pid), buyer: tname(demo.sell.buyer), price: demo.sell.price, net: demo.sell.price - Math.floor(demo.sell.price / 10), retain: Math.floor(demo.sell.price / 2) } : null,
    target: demo.target ? { cid: demo.target.cid, name: pname(demo.target.pid), seller: tname(demo.target.seller), price: demo.target.price, mine, pendingUntil: c?.status === 'pending' ? c.expires_at ?? null : null } : null,
    sign: demo.sign ? { name: pname(demo.sign.pid), form: form(demo.sign.pid), avg: avg(demo.sign.pid), done: !!signed } : null,
    extend: demo.extend ? { name: pname(demo.extend.pid), avg: avg(demo.extend.pid), done: !!ext } : null,
    trade: dk ? { id: dk.id, from: tname(dk.team_id), status: dk.status, gets: its.filter((i) => i.to_team_id === teamId).map(label), gives: its.filter((i) => i.from_team_id === teamId).map(label) } : null,
    cup: demo.cup ? { util: demo.cup.util ? pname(demo.cup.util) : null, done: (lu?.UTIL ?? []).length > 0 } : null,
  };
}
