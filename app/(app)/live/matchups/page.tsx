import { buildPreviews } from '@/lib/mens-preview';
import { redirect } from 'next/navigation';
import { LiveMatchups } from '@/components/live/live-matchups';
import { getLeague, getMe } from '@/lib/data';
import { buildMensRound } from '@/lib/mens-round';
import { currentPairs } from '@/lib/season-server';
import { buildCup } from '@/lib/cup-data';
import { buildMatchday } from '@/lib/matchday-data';
import { myMinis } from '@/lib/minis';
import { HISTORY_ROUNDS, HISTORY_SEASON, buildHistoryRound, roundName } from '@/lib/history';
import { isLegacyLeague } from '@/lib/league-scope';

export const metadata = { title: 'Live Matchups' };
export const dynamic = 'force-dynamic';

export default async function MatchupsPage({ searchParams }: { searchParams: Promise<{ r?: string; g?: string }> }) {
  const me = await getMe();
  if (!me) redirect('/');
  const { r, g } = await searchParams;
  const league = await getLeague();
  const cup = await buildCup(league, me.team_id);
  const [md, minis] = await Promise.all([buildMatchday(league, me.team_id, cup), myMinis(league, me.team_id)]);
  const legacy = await isLegacyLeague();
  const rounds = [
    { value: `2027-${md.round}`, label: `Round ${md.round} · this week`, group: '2027' },
    ...(legacy ? HISTORY_ROUNDS : []).slice().reverse().map((n) => ({ value: `${HISTORY_SEASON}-${n}`, label: `${roundName(n)} · completed`, group: String(HISTORY_SEASON) })),
  ];
  const m = /^(\d{4})-(\d{1,2})$/.exec(r ?? '');
  const hist = legacy && m && Number(m[1]) === HISTORY_SEASON && HISTORY_ROUNDS.includes(Number(m[2])) ? buildHistoryRound(Number(m[2]), league, me.team_id, g ?? null) : null;
  const sel = hist ? `${HISTORY_SEASON}-${hist.round}` : rounds[0].value;
  const mens = buildMensRound(league, await currentPairs());
  mens.previews = buildPreviews(league, mens.teams.map((t) => ({ id: t.id, starters: t.players.filter((p) => p.line !== 'BENCH').map((p) => p.id) })));
  return <LiveMatchups mens={mens} md={md} rounds={rounds} sel={sel} history={hist} minis={minis} />;
}
