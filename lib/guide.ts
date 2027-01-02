// The tutorial and the guide popup: the league's contract rules in the few numbers they quote, and the sums behind the
// worked examples (the same maths as lib/contracts.ts and the database, kept here so the popups can run in the browser).

export interface GuideRules {
  season: number; keeperCap: number; softCap: number; keepers: number; maxYears: number; homeGrown: number;
  ktPerK: number; stdPct: number; highPct: number; highPrem: number; nonePrem: number;
  retain: number; levy: number; maxBuys: number; startKt: number; deficit: number; extras: boolean;
}
type Row = Record<string, unknown> | null | undefined;
export function guideRules(s: Row): GuideRules {
  const n = (k: string, d: number) => (s && s[k] != null ? Number(s[k]) : d);
  return {
    season: n('season', 2027), keeperCap: n('keeper_cap_k', 925), softCap: n('season_cap_k', 1150), keepers: n('keepers', 18), maxYears: n('max_years', 5), homeGrown: n('home_grown_pct', 20),
    ktPerK: n('kt_per_k', 100), stdPct: n('clause_std_pct', 25), highPct: n('clause_high_pct', 50), highPrem: n('high_pct', 20), nonePrem: n('none_pct', 40),
    retain: n('retain_pct', 50), levy: n('levy_pct', 10), maxBuys: n('max_buys', 2), startKt: n('start_kt', 1000), deficit: n('deficit_max_k', 20),
    extras: s?.shares_open == null ? true : !!s.shares_open,
  };
}

export type GTier = 'standard' | 'high' | 'none';
export const LENGTHS: Record<number, number> = { 1: 1.1, 2: 1.05, 3: 1, 4: 0.925, 5: 0.85 };
export const gPrice = (r: GuideRules, value: number, years: number, tier: GTier = 'standard') =>
  Math.round(Math.max(5, Math.round(value * (LENGTHS[years] ?? 0.85))) * (1 + (tier === 'high' ? r.highPrem : tier === 'none' ? r.nonePrem : 0) / 100));
export const gClause = (r: GuideRules, value: number, tier: GTier) => (tier === 'none' ? null : Math.round((value * r.ktPerK * (tier === 'high' ? r.highPct : r.stdPct)) / 100));
export const gk = (n: number) => `$${Math.round(n).toLocaleString('en-AU')}k`;
export const gkt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;

/** A coach's own numbers, shown at the top of each guide tab. */
export interface GuideClub {
  name: string; salary: number; cap: number; keeperCap: number; kept: number; bank: number;
  best: { name: string; salary: number; value: number; years: number } | null;
  expiring: { id: number; name: string; value: number }[];
  unsigned: number;
}
