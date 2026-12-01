// Demo leagues: a private copy of a league two seasons in, built for each visitor by demo_start() and cleared after 24h.
// The guide walks them through a release clause sale and a buy, then points them at the rest of the platform.
import { createClient } from '@/lib/supabase/server';

export interface DemoSettings {
  expires: string; step: 'welcome' | 'sale' | 'buy' | 'explore' | 'done'; bots: number[]; seen?: string[];
  sell?: { cid: number; pid: number; price: number; buyer: number } | null;
  target?: { cid: number; pid: number; price: number; seller: number } | null;
}
export interface DemoGuideData {
  step: DemoSettings['step']; expires: string; teamId: number; bank: number; seen: string[];
  share: { name: string; qty: number; cost: number; now: number } | null;
  sell: { name: string; buyer: string; price: number; net: number; retain: number } | null;
  target: { cid: number; name: string; seller: string; price: number; mine: boolean; pendingUntil: string | null } | null;
}

export async function getDemoGuide(teamId: number, demo: DemoSettings): Promise<DemoGuideData> {
  const supabase = await createClient();
  const ids = [demo.sell?.pid, demo.target?.pid].filter((x): x is number => !!x);
  const [{ data: bank }, { data: players }, { data: teams }, { data: tgt }, { data: claim }, { data: sh }] = await Promise.all([
    supabase.rpc('kc_bank', { t: teamId }),
    ids.length ? supabase.from('players').select('id, name').in('id', ids) : Promise.resolve({ data: [] as { id: number; name: string }[] }),
    supabase.from('teams').select('id, name'),
    demo.target ? supabase.from('kc_contracts').select('team_id').eq('id', demo.target.cid).maybeSingle() : Promise.resolve({ data: null }),
    demo.target ? supabase.from('kc_claims').select('status, expires_at').eq('contract_id', demo.target.cid).eq('buyer_team', teamId).order('id', { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('kc_shares').select('player_id, qty, cost_kt, players(name)').eq('team_id', teamId).order('cost_kt', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const s0 = sh as { player_id: number; qty: number; cost_kt: number; players: { name: string } | null } | null;
  const nowPx = s0 ? Number((await supabase.from('kc_rate_cache').select('rate_k').eq('player_id', s0.player_id).maybeSingle()).data?.rate_k ?? 0) : 0;
  const pname = (id?: number) => (players ?? []).find((p) => p.id === id)?.name ?? 'your player';
  const tname = (id?: number) => (teams ?? []).find((t) => t.id === id)?.name ?? 'a rival club';
  const mine = (tgt as { team_id?: number } | null)?.team_id === teamId;
  const c = claim as { status?: string; expires_at?: string } | null;
  let step = demo.step;
  // The buy went through (the bot let him go, or the minute ran out): move on.
  if (step === 'buy' && mine) step = 'explore';
  return {
    step, expires: demo.expires, teamId, bank: typeof bank === 'number' ? bank : Number(bank ?? 0), seen: demo.seen ?? [],
    share: s0 ? { name: s0.players?.name ?? 'a player', qty: s0.qty, cost: s0.cost_kt, now: nowPx * s0.qty } : null,
    sell: demo.sell ? { name: pname(demo.sell.pid), buyer: tname(demo.sell.buyer), price: demo.sell.price, net: demo.sell.price - Math.floor(demo.sell.price / 10), retain: Math.floor(demo.sell.price / 2) } : null,
    target: demo.target ? { cid: demo.target.cid, name: pname(demo.target.pid), seller: tname(demo.target.seller), price: demo.target.price, mine, pendingUntil: c?.status === 'pending' ? c.expires_at ?? null : null } : null,
  };
}
