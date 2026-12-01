// Pay a rival player's release clause: a step-by-step popup (player, new contract, what his club can do, review),
// then swipe to pay. Mirrors kc_buy, so every blocker the database would raise shows up front.
import { notFound } from 'next/navigation';
import { clauseKt, getContracts, playerAge } from '@/lib/contracts';
import { photoUrl } from '@/lib/photos';
import { createClient } from '@/lib/supabase/server';
import { ClauseFlow } from '@/components/contracts/ClauseFlow';
import '@/components/contracts/contracts.css';

export const dynamic = 'force-dynamic';

export default async function ClausePage({ params }: { params: Promise<{ cid: string }> }) {
  const { cid } = await params;
  const d = await getContracts();
  const s = d.settings;
  if (!s || !d.ready || !d.me || d.me.is_guest) notFound();
  const c = d.active.find((x) => x.id === Number(cid));
  if (!c) notFound();
  const me = d.me.team_id;
  const mine = d.clubs.get(me);
  const p = d.players.get(c.player_id);
  const owner = d.teams.find((t) => t.id === c.team_id);
  const rate = d.rates.get(c.player_id) ?? 0;
  const fa = d.freeAgents.find((f) => f.player_id === c.player_id);
  const price = clauseKt(s, c, rate, fa?.kind === 'pending');
  const windowOpen = !!s.window_open && (!s.window_closes_at || new Date(s.window_closes_at) > new Date());
  const joinSeason = windowOpen ? s.season : s.season + 1;
  const committed = [...d.active, ...d.pending].filter((x) => x.team_id === me && x.start_season <= joinSeason && x.end_season >= joinSeason).reduce((t, x) => t + x.salary_k, 0);
  const used = d.claims.filter((x) => x.buyer_team === me && x.status !== 'cancelled' && (!s.window_opened_at || x.created_at >= s.window_opened_at)).length;
  const claim = d.claims.find((x) => x.status === 'pending' && x.contract_id === c.id);
  const moving = d.pending.some((x) => x.player_id === c.player_id && x.team_id !== c.team_id);
  const onAuction = d.auctions.some((a) => a.contract_id === c.id);
  // First season: clauses wait until contracts are locked and the draft is posted (kc_clauses_closed_reason).
  const { data: closedWhy } = await (await createClient()).rpc('kc_clauses_closed_reason');
  const closed = (closedWhy as string | null) ?? (c.provisional ? 'His contract is still provisional. Release clauses open once contracts are locked on deadline day.' : null);
  const blockers = [
    c.team_id === me && 'He’s already yours.',
    price == null && ((c.ext?.tier ?? c.tier) === 'none' ? (c.ext ? 'He’s been extended with no release clause, so he can’t be bought.' : 'He signed with no release clause, so he can’t be bought.') : c.tier === 'none' ? 'He signed with no release clause, so he can’t be bought.' : c.tier === 'protected' ? 'He’s on a protected draft deal: no clause until the mid-season window.' : 'His clause isn’t available right now.'),
    claim && `${d.teams.find((t) => t.id === claim.buyer_team)?.name ?? 'Another club'} has already paid his clause. His club is deciding.`,
    moving && 'He’s already signed with another club for next season.',
    onAuction && 'He’s up for auction. Bid there instead.',
    used >= s.max_buys && `You’ve paid ${s.max_buys} clauses this period, the most allowed.`,
  ].filter(Boolean) as string[];
  return (
    <div className="kc-page" style={{ minHeight: '100dvh' }}>
      <ClauseFlow
        contractId={c.id}
        player={{ id: c.player_id, name: p?.full_name ?? p?.name ?? `Player ${c.player_id}`, positions: p?.positions ?? [], club: p?.afl_club ?? null, age: playerAge(p),
          average: p?.average ?? null, games: p?.games ?? null, img: p ? photoUrl(p) : null }}
        owner={{ id: c.team_id ?? 0, name: owner?.name ?? 'His club' }}
        contract={{ salary: Math.max(c.salary_k, c.ext?.salary_k ?? 0), end: c.end_season, tier: c.ext?.tier ?? c.tier, extended: !!c.ext }}
        rate={rate} price={price ?? 0} bank={mine?.bank ?? 0} capRoom={s.season_cap_k - committed} seasonCap={s.season_cap_k}
        joinSeason={joinSeason} season={s.season} windowOpen={windowOpen} maxYears={s.max_years} used={used} maxBuys={s.max_buys}
        retainPct={s.retain_pct ?? 50} levyPct={s.levy_pct} blockers={blockers} closed={closed}
        tiers={{ highPrem: s.high_pct, nonePrem: s.none_pct, stdPct: s.clause_std_pct, highPct: s.clause_high_pct, ktPerK: Number(s.kt_per_k) }}
      />
    </div>
  );
}
