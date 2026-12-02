// Rows for the Trademarket's release clause and free agent tabs, built once on the server.
import { playerAge, priceDeal, TIER_LABEL } from '@/lib/contracts';
import type { getMarket } from '@/lib/market';
import type { FaRow, FaStatus } from '@/components/trade/FreeAgentBoard';

type Market = Awaited<ReturnType<typeof getMarket>>;

export interface ClauseBoardRow {
  cid: number; pid: number; n: string; fn: string; pos: string[]; club: string | null; age: number | null; avg: number | null; g: number;
  own: string; ownId: number; sal: number; ends: number; tier: string; v: number; clause: number;
  /** why the viewer can't buy it right now, or null */ block: string | null; claimed: boolean;
}

/** Everyone a club can offer a contract to: open, pending, redraft free agents, plus final-year players coming. */
export function buildFaRows(m: Market): FaRow[] {
  const { d, s, meId, teamName, allPlayers, pname } = m;
  const rows: FaRow[] = [];
  const seen = new Set<number>();
  const add = (pid: number, st: FaStatus, extra: Partial<FaRow>) => {
    if (seen.has(pid)) return;
    seen.add(pid);
    const p = allPlayers.get(pid);
    const v = d.rates.get(pid) ?? 0;
    const c = d.byPlayer.get(pid);
    const deal = (y: number) => (s ? priceDeal(s, v, y, 'standard').salary : v);
    const log = (p?.games_log ?? []).map((g) => g[1]).filter((x): x is number => x != null);
    rows.push({
      pid, faId: null, n: p?.name ?? pname(pid), fn: p?.full_name ?? p?.name ?? pname(pid), pos: p?.positions ?? [], club: p?.afl_club ?? null, age: playerAge(p),
      st, from: null, l5: log.length ? log.slice(-5) : (p?.last5 ?? []).filter((x) => x != null).slice(-5), avg: p?.average ?? null, g: p?.games ?? 0,
      sal: c?.salary_k ?? null, ends: c?.end_season ?? null, tier: c ? TIER_LABEL[c.tier] : null,
      v, d1: deal(1), d3: deal(3), d5: deal(5), offers: 0, closes: null, mine: false, myOffer: false, ...extra,
    });
  };
  for (const f of d.freeAgents) {
    const st: FaStatus = f.kind === 'open' ? 'open' : f.kind === 'redraft' ? 'redraft' : 'pending';
    add(f.player_id, st, { faId: f.id, from: f.ex_team ? teamName(f.ex_team) : null, offers: f.offers, closes: f.kind === 'redraft' ? f.match_by ?? null : f.closes_at, mine: f.ex_team === meId, myOffer: d.myOffers.some((o) => o.fa_id === f.id) });
  }
  for (const { c } of m.comingFa) add(c.player_id, 'final', { from: teamName(c.team_id), mine: c.team_id === meId });
  return rows.sort((a, b) => b.v - a.v);
}

/** Other clubs' players with a release clause, cheapest first, with whether the viewer could pay it now. */
export function buildClauseRows(m: Market): ClauseBoardRow[] {
  const { d, s, meId, teamName } = m;
  const myClub = meId ? d.clubs.get(meId) : null;
  const buysUsed = meId && s?.window_opened_at ? d.claims.filter((c) => c.buyer_team === meId && c.status !== 'cancelled' && new Date(c.created_at) >= new Date(s.window_opened_at!)).length : 0;
  const claimed = new Set(d.claims.filter((c) => c.status === 'pending').map((c) => c.contract_id));
  return m.clauses.map(({ c, p, rate, clause }) => {
    const fits = myClub && s ? myClub.salary + c.salary_k <= s.season_cap_k : false;
    const block = !meId ? 'Coaches only' : claimed.has(c.id) ? 'Clause paid · 48h' : !fits ? 'Over your cap' : myClub && myClub.bank < clause ? 'Not enough KT' : s && buysUsed >= s.max_buys ? 'Buys used' : null;
    return {
      cid: c.id, pid: c.player_id, n: p?.name ?? m.pname(c.player_id), fn: p?.full_name ?? p?.name ?? m.pname(c.player_id), pos: p?.positions ?? [], club: p?.afl_club ?? null,
      age: playerAge(p), avg: p?.average ?? null, g: p?.games ?? 0, own: teamName(c.team_id), ownId: c.team_id, sal: c.salary_k, ends: c.end_season,
      tier: TIER_LABEL[c.tier], v: rate, clause, block, claimed: claimed.has(c.id),
    };
  });
}
