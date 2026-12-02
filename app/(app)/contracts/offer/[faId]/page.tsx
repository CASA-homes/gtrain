import { notFound } from 'next/navigation';
import { getLeague } from '@/lib/data';
import { getContracts, playerAge } from '@/lib/contracts';
import { OfferFlow } from '@/components/contracts/OfferFlow';
import { getLeagueRules } from '@/lib/league-rules-server';
import '@/components/contracts/contracts.css';

export const dynamic = 'force-dynamic';

export default async function OfferPage({ params }: { params: Promise<{ faId: string }> }) {
  const { faId } = await params;
  const [d, league, rules] = await Promise.all([getContracts(), getLeague(), getLeagueRules()]);
  const f = d.freeAgents.find((x) => x.id === Number(faId));
  if (!f || !d.settings || !d.me || d.me.is_guest || ((f.kind === 'pending' || f.kind === 'offseason' || f.kind === 'redraft') && f.ex_team === d.me.team_id)) notFound();
  const s = d.settings;
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const live = (today >= rules.dates.mid_open && today <= rules.dates.mid_close) || (s.window_kind === 'midseason' && s.window_open && !!s.window_closes_at && new Date(s.window_closes_at) > new Date());
  const exContract = d.active.some((c) => c.player_id === f.player_id && c.team_id === f.ex_team);
  const moveNow = f.kind === 'redraft' && (live || !!f.match_by || !exContract);
  const p = d.players.get(f.player_id);
  const club = d.clubs.get(d.me.team_id)!;
  const mine = d.myOffers.find((o) => o.fa_id === f.id) ?? null;
  const picks = [...league.picks, ...league.extraPicks].filter((pk) => pk.owner_team_id === d.me!.team_id)
    .map((pk) => ({ id: pk.id, label: `${pk.year} ${pk.kind === 'msd' ? 'MSD ' : ''}R${pk.round}${pk.overall ? ` · pick ${pk.overall}` : ''}`, overall: pk.overall ?? (pk.round - 1) * 10 + 5 }));
  return (
    <div className="kc-page" style={{ minHeight: '100dvh' }}>
      <OfferFlow
        fa={{ id: f.id, offers: f.offers, closesAt: f.closes_at, exTeam: d.teams.find((t) => t.id === f.ex_team)?.name ?? null, exRank: f.ex_team ? d.ladderRank.get(f.ex_team) ?? null : null, pending: f.kind === 'pending', offseason: f.kind === 'offseason', redraft: f.kind === 'redraft', moveNow }}
        player={{ name: p?.name ?? `Player ${f.player_id}`, positions: p?.positions ?? [], club: p?.afl_club ?? null, age: playerAge(p), average: p?.average ?? null, games: p?.games ?? null }}
        rate={d.rates.get(f.player_id) ?? 0}
        settings={s} bank={club.bank} salary={f.kind === 'pending' || (f.kind === 'redraft' && !moveNow) ? club.nextSalary : club.salary} picks={picks} existing={mine}
      />
    </div>
  );
}
