import { positionsFor } from '@/lib/position-overrides';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import freeAgentData from '@/lib/free-agent-players.json';
import { buildAttrs, type Attr } from '@/lib/scouting';
import { FUTURE_CORE, FUTURE_PIN, FUTURE_MAX_AGE, FUTURE_PICKS, prospectScore, futureScore, lineTotals, simulate2027, type Projection } from '@/lib/projection';
const isFutureAge = (p: PlayerRow) => { const a = age(p.birth_date); return a != null && a <= FUTURE_MAX_AGE; };
import {
  age, best22, best18Total, savedLineup, buildRatings, primaryLine, statusFromRank, LINES,
  type Best22, type Box, type GameLog, type Hist, type Line, type PlayerRow, type Slot, type Ratings, type Status,
} from '@/lib/ratings';

export const CURRENT_SEASON = 2026;

// Every player nobody in the league owns, from the Keeper board with full DFS stats (scripts/fa-pull.py → fa-build.py).
type FARow = Omit<PlayerRow, 'team_id' | 'is_keeper' | 'is_rookie_keeper' | 'photo_path' | 'list_status' | 'lineup'> & { owned_pct: string };
const FA_ROWS = (freeAgentData as unknown as { updated: string; players: FARow[] }).players;
import { DRAFT_2026, type Draftee } from '@/lib/draft-2026';
export const FREE_AGENTS_UPDATED = (freeAgentData as unknown as { updated: string }).updated;

export interface Team {
  id: number; name: string; coach_name: string; short_code: string; keeper_id: number | null; status_override: Status | null; logo_url?: string | null;
  /** the club's chosen highlight colour (0021), e.g. #2563c9 */
  colour?: string | null;
  /** clubhouse sections the coach has switched off (0021) */
  clubhouse_hide?: string[] | null;
}
export interface Pick { id: number; year: number; round: number; overall: number | null; original_team_id: number; owner_team_id: number; is_optional: boolean; kind?: 'draft' | 'msd' | 'bonus'; bonus?: string | null; slot_first?: boolean }
export interface Me { user_id: string; email: string; team_id: number; is_commish: boolean; display_name: string | null; is_guest?: boolean }

export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  // getClaims verifies the session locally; one query then gets the member and whether their club is a guest club.
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return null;
  const q = await supabase.from('members').select('*, teams(is_guest)').eq('user_id', uid).maybeSingle();
  if (!q.error) {
    if (!q.data) return null;
    const { teams, ...m } = q.data as Me & { teams: { is_guest?: boolean } | null };
    // Guests (no G-Train club) sign in with a guest club so they can play the Live Matchups mini games.
    return { ...(m as Me), is_guest: !!teams?.is_guest };
  }
  const { data } = await supabase.from('members').select('*').eq('user_id', uid).maybeSingle();
  if (!data) return null;
  const t = await supabase.from('teams').select('is_guest').eq('id', data.team_id).maybeSingle();
  return { ...(data as Me), is_guest: !t.error && !!t.data?.is_guest };
});

/** The signed-in coach, or null for guests: league actions (trades, keepers, news) use this so guests can only look. */
export const getCoach = cache(async (): Promise<Me | null> => {
  const me = await getMe();
  return me && !me.is_guest ? me : null;
});

export interface TeamAnalysis {
  team: Team;
  players: PlayerRow[];
  best: Best22;              // auto-picked, used for rankings
  lineup: Best22;            // what the coach has set (falls back to best)
  lineupSaved: boolean;
  best18: number;
  rank: number;              // by Best 18 total
  status: Status;
  lineStrength: Record<Line, { score: number; rank: number }>;
  premierships: number[];
  projection: Projection;          // 2027: keepers + simulated redraft
  projectedStatus: Status;         // what the model says
  future: { score: number; rank: number; avgAge: number | null; avgPotential: number | null; lines: Record<Line, number>; picks: number[] };  // lines = league rank per line
}

export interface League {
  teams: Team[];
  players: PlayerRow[];
  /** Unowned players. team_id is 0. Rated against the rostered pool without changing it. */
  freeAgents: PlayerRow[];
  ownedPct: Map<number, string>;
  /** the 2026 draft class (2027 tab): each pick with the player it became, rostered or free agent */
  draftClass: { pick: Draftee; id: number }[];
  ratings: Map<number, Ratings>;
  attrs: Map<number, Attr[]>;
  byTeam: Map<number, TeamAnalysis>;
  seasons: { year: number; premier_id: number; runner_up_id: number; spoon_id: number; medal: string | null; gf_winner_score: number | null; gf_loser_score: number | null }[];
  picks: Pick[];
  /** Mid-season draft and bonus picks (migration 0020). Kept apart so the national-draft maths ignore them. */
  extraPicks: Pick[];
  ladder: { season: number; team_id: number; rank: number; wins: number; losses: number; draws: number; points: number; pts_for: number; pts_against: number }[];
}

/** Teams without guest clubs. Tries the newest columns first (logo 0016, guests 0013) and falls back if a migration hasn't run. */
async function loadTeams(supabase: Awaited<ReturnType<typeof createClient>>): Promise<{ data: Team[] | null; error: unknown }> {
  for (const cols of ['id,name,coach_name,short_code,keeper_id,status_override,is_guest,logo_url,colour,clubhouse_hide', 'id,name,coach_name,short_code,keeper_id,status_override,is_guest,logo_url', 'id,name,coach_name,short_code,keeper_id,status_override,is_guest']) {
    const r = await supabase.from('teams').select(cols).order('id');
    if (!r.error) return { data: ((r.data ?? []) as unknown as (Team & { is_guest?: boolean })[]).filter((t) => !t.is_guest), error: null };
  }
  const r = await supabase.from('teams').select('id,name,coach_name,short_code,keeper_id,status_override').order('id');
  return { data: (r.data ?? null) as Team[] | null, error: r.error };
}

/** Everything the clubhouse, player and league pages need, in one round trip per table. */
// League data is the same for every member of a league, so it's kept in memory between requests and reused while the
// database's data stamp (bumped by any change to teams, lists, players, stats, ladder or picks) hasn't moved.
// data_stamp() is null for non-members, who always get a fresh, RLS-filtered load. Treat the result as read-only.
type LeagueCacheEntry = { v: number; league: League };
const leagueMemo: Map<number, LeagueCacheEntry> = ((globalThis as unknown as { __khqLeague?: Map<number, LeagueCacheEntry> }).__khqLeague ??= new Map());

export const getLeague = cache(async (): Promise<League> => {
  const supabase = await createClient();
  const lid = await currentLeagueId();
  const { data: stamp } = await supabase.rpc('data_stamp');
  const v = typeof stamp === 'number' ? stamp : stamp != null ? Number(stamp) : null;
  if (v == null) return buildLeague(await fetchLeagueRaw(supabase));
  const hit = leagueMemo.get(lid);
  if (hit && hit.v === v) return hit.league;
  // The raw tables are also kept in Vercel's shared data cache under the stamp, so a fresh server instance skips the
  // database. Only members reach here (non-members get a null stamp), and a member's view of league data is the same
  // for everyone in the league. A failed load throws, so it's never cached.
  const raw = await unstable_cache(() => fetchLeagueRaw(supabase, true), ['khq-league-raw', String(lid), String(v)], { revalidate: 6 * 3600 })();
  const league = buildLeague(raw);
  leagueMemo.set(lid, { v, league });
  return league;
});

type LeagueRaw = { teams: unknown[]; squad: unknown[]; seasons: unknown[]; ladder: unknown[]; picks: unknown[]; ids?: { id: number; dfs_id: string }[]; all?: unknown[] };

async function fetchLeagueRaw(supabase: Awaited<ReturnType<typeof createClient>>, strict = false): Promise<LeagueRaw> {
  const [teamsQ, squadQ, seasonsQ, ladderQ, picksQ, idsQ, allQ] = await Promise.all([
    loadTeams(supabase),
    (() => {
      const sel = (pos: boolean) => supabase.from('squad').select(`
      team_id, is_keeper, is_rookie_keeper, lineup${pos ? ', lineup_pos' : ''},
      players!inner ( id, name, full_name, positions, afl_club, birth_date, draft_pick, draft_year, dfs_id, height_cm, debut_year, career_games, hist, photo_path, list_status, jumper,
        player_seasons ( season, games, average, last5, status, box, games_log ) )`);
      // lineup_pos arrives with migration 0014; until it's run, load without it.
      return sel(true).then((r) => (r.error ? sel(false) : r));
    })(),
    supabase.from('seasons').select('*').order('year', { ascending: false }),
    supabase.from('ladder').select('*').order('rank'),
    (() => {
      // kind arrives with migration 0020 (mid-season draft picks); until it's run, every pick is a draft pick.
      // bonus / slot_first arrive with 0025 (Knockout Cup prize picks).
      const sel = (cols: string) => supabase.from('picks').select(`id, year, round, overall, original_team_id, owner_team_id, is_optional${cols}`)
        .in('year', [CURRENT_SEASON + 1, CURRENT_SEASON + 2]).order('year').order('round').order('overall').order('id');
      return sel(', kind, bonus, slot_first').then((r) => (r.error ? sel(', kind') : r)).then((r) => (r.error ? sel('') : r));
    })(),
    // Database ids by AFL (Champion Data) id, so unrostered free agents carry the same id as their database record.
    supabase.from('players').select('id, dfs_id').not('dfs_id', 'is', null).range(0, 9999),
    // Every player in the database, so a league's free agents are everyone not on one of its lists (not just the
    // players nobody owns in G-Train, which is what the saved free-agent snapshot holds).
    supabase.from('players').select(`id, name, full_name, positions, afl_club, birth_date, draft_pick, draft_year, dfs_id, height_cm, debut_year, career_games, hist, photo_path, list_status, jumper,
      player_seasons ( season, games, average, last5, status, box, games_log )`).range(0, 4999),
  ]);
  if (strict) {
    const bad = [teamsQ, squadQ, seasonsQ, ladderQ, picksQ].find((q) => q.error || q.data == null);
    if (bad) throw new Error('League data failed to load');
  }
  return { teams: teamsQ.data ?? [], squad: squadQ.data ?? [], seasons: seasonsQ.data ?? [], ladder: ladderQ.data ?? [], picks: picksQ.data ?? [], ids: (idsQ.data ?? []) as { id: number; dfs_id: string }[], all: allQ.data ?? [] };
}

function buildLeague(raw: LeagueRaw): League {
  const allPicks = ((raw.picks) as unknown as Pick[]).map((p) => ({ ...p, kind: p.kind ?? 'draft' }));
  const picks = allPicks.filter((p) => p.kind === 'draft');
  const extraPicks = allPicks.filter((p) => p.kind !== 'draft');

  const teams = raw.teams as Team[];
  type SquadRow = {
    team_id: number; is_keeper: boolean; is_rookie_keeper: boolean; lineup: Slot | null; lineup_pos?: number | null;
    players: { id: number; name: string; full_name: string | null; positions: Line[]; afl_club: string | null; birth_date: string | null;
      draft_pick: number | null; draft_year: number | null; dfs_id: string | null; height_cm: number | null; debut_year: number | null; career_games: number | null; hist: Hist[] | null; jumper?: number | null; photo_path: string | null; list_status: string | null;
      player_seasons: { season: number; games: number | null; average: number | null; last5: (number | null)[] | null; status: string | null; box: Box | null; games_log?: GameLog[] | null }[] };
  };
  const players: PlayerRow[] = (raw.squad as unknown as SquadRow[]).map((s) => {
    const cur = s.players.player_seasons.find((x) => x.season === CURRENT_SEASON);
    return {
      id: s.players.id, name: s.players.name, positions: positionsFor(s.players.full_name, s.players.positions), afl_club: s.players.afl_club,
      birth_date: s.players.birth_date, draft_pick: s.players.draft_pick, draft_year: s.players.draft_year,
      full_name: s.players.full_name, dfs_id: s.players.dfs_id, height_cm: s.players.height_cm,
      debut_year: s.players.debut_year, career_games: s.players.career_games, hist: s.players.hist, photo_path: s.players.photo_path, list_status: s.players.list_status, jumper: s.players.jumper ?? null, box: cur?.box ?? null, games_log: cur?.games_log ?? null, lineup: s.lineup ?? null, lineup_pos: s.lineup_pos ?? null,
      team_id: s.team_id, is_keeper: s.is_keeper, is_rookie_keeper: s.is_rookie_keeper,
      games: cur?.games ?? null, average: cur?.average != null ? Number(cur.average) : null,
      last5: cur?.last5 ?? [], status: cur?.status ?? null,
    };
  });

  const rosteredIds = new Set(players.map((p) => p.dfs_id).filter(Boolean));
  const dbId = new Map((raw.ids ?? []).map((x) => [x.dfs_id, x.id]));
  const freeAgents: PlayerRow[] = FA_ROWS.filter((f) => !f.dfs_id || !rosteredIds.has(f.dfs_id)).map(({ owned_pct: _o, ...f }) => ({
    ...f, id: (f.dfs_id && dbId.get(f.dfs_id)) || f.id, team_id: 0, is_keeper: false, is_rookie_keeper: false, photo_path: null, list_status: null, lineup: null,
  }));
  const ownedPct = new Map(FA_ROWS.map((f) => [(f.dfs_id && dbId.get(f.dfs_id)) || f.id, f.owned_pct]));
  // Anyone in the database who is on neither this league's lists nor the snapshot joins the free agents too.
  {
    const taken = new Set<number>([...players.map((p) => p.id), ...freeAgents.map((p) => p.id)]);
    const takenDfs = new Set<string>([...players, ...freeAgents].map((p) => p.dfs_id).filter((x): x is string => !!x));
    for (const r of (raw.all ?? []) as SquadRow['players'][]) {
      if (taken.has(r.id) || (r.dfs_id && takenDfs.has(r.dfs_id))) continue;
      if (r.list_status === 'Delisted' || r.list_status === 'Retired') continue;
      const cur = (r.player_seasons ?? []).find((x) => x.season === CURRENT_SEASON);
      freeAgents.push({
        id: r.id, name: r.name, positions: positionsFor(r.full_name, r.positions), afl_club: r.afl_club, birth_date: r.birth_date,
        draft_pick: r.draft_pick, draft_year: r.draft_year, full_name: r.full_name, dfs_id: r.dfs_id, height_cm: r.height_cm,
        debut_year: r.debut_year, career_games: r.career_games, hist: r.hist, photo_path: r.photo_path, list_status: r.list_status, jumper: (r as { jumper?: number | null }).jumper ?? null,
        box: cur?.box ?? null, games_log: cur?.games_log ?? null, lineup: null, lineup_pos: null,
        team_id: 0, is_keeper: false, is_rookie_keeper: false,
        games: cur?.games ?? null, average: cur?.average != null ? Number(cur.average) : null, last5: cur?.last5 ?? [], status: cur?.status ?? null,
      } as PlayerRow);
      taken.add(r.id);
    }
  }
  // The 2026 draft class. Re-drafted and re-listed players keep their record (now at the club that picked them);
  // everyone else joins the free agents until a coach drafts him.
  const byName = new Map([...players, ...freeAgents].filter((p) => p.full_name).map((p) => [p.full_name!.toLowerCase(), p]));
  const draftClass: League['draftClass'] = DRAFT_2026.map((d) => {
    const hit = byName.get(d.name.toLowerCase());
    if (hit) { hit.afl_club = d.club; return { pick: d, id: hit.id }; }
    const [first, ...rest] = d.name.split(' ');
    const id = 30_000_000 + (d.kind === 'national' ? 0 : 500) + d.pick;
    freeAgents.push({
      id, name: `${first[0]}. ${rest.join(' ')}`, full_name: d.name, positions: [d.pos], afl_club: d.club, birth_date: d.dob,
      draft_pick: d.kind === 'national' ? d.pick : null, draft_year: 2026, dfs_id: null, height_cm: d.height, debut_year: null, career_games: 0,
      hist: [], box: null, games_log: null, games: 0, average: null, last5: [], status: null,
      team_id: 0, is_keeper: false, is_rookie_keeper: false, photo_path: null, list_status: null, lineup: null,
    } as PlayerRow);
    ownedPct.set(id, '0%');
    return { pick: d, id };
  });
  const ratings = buildRatings(players, freeAgents);
  const seasons = raw.seasons as League['seasons'];

  const analyses = teams.map((team) => {
    const ps = players.filter((p) => p.team_id === team.id);
    const best = best22(ps);
    return { team, players: ps, best, lineup: savedLineup(ps) ?? best, lineupSaved: !!savedLineup(ps), best18: best18Total(best) };
  });
  const order = [...analyses].sort((a, b) => b.best18 - a.best18);

  // Line strength: sum of the line's starters, ranked across the league.
  const lineScores = new Map<number, Record<Line, number>>();
  for (const a of analyses) {
    lineScores.set(a.team.id, Object.fromEntries(LINES.map((l) => [l, a.best.lines[l].reduce((s, p) => s + (p.average ?? 0), 0)])) as Record<Line, number>);
  }
  const projection = simulate2027(players, teams.map((t) => t.id),
    picks.filter((p) => p.year === CURRENT_SEASON + 1 && p.overall != null) as { overall: number; owner_team_id: number }[]);
  // Future build: only kept players (set keepers, or the projected 18) aged 23 or under count. Each team's best eight of them, plus line-by-line strength on future scores.
  const futureByTeam = teams.map((t) => {
    const kept = new Set(projection.get(t.id)?.keepers ?? []);
    const mine = players.filter((p) => p.team_id === t.id && kept.has(p.id) && isFutureAge(p))
      .map((p) => ({ p, f: futureScore(p, ratings.get(p.id)?.potential ?? null, ratings.get(p.id)?.lineBonus ?? 0, ratings.get(p.id)?.lineEdge ?? 0) }))
      .sort((x, y) => y.f - x.f);
    // Best two 2027 picks join the pool as prospects before taking the best eight.
    const prospects = picks.filter((pk) => pk.year === CURRENT_SEASON + 1 && pk.owner_team_id === t.id && pk.overall)
      .map((pk) => ({ overall: pk.overall!, f: prospectScore(pk.overall!) })).sort((x, y) => y.f - x.f).slice(0, FUTURE_PICKS);
    const core = mine.slice(0, FUTURE_CORE);
    const pool = [...mine.map((x) => x.f), ...prospects.map((x) => x.f)].sort((x, y) => y - x).slice(0, FUTURE_CORE);
    const countedPicks = prospects.filter((x) => pool.includes(x.f)).map((x) => x.overall);
    const ages = core.map((x) => age(x.p.birth_date)).filter((x): x is number => x != null);
    const pots = core.map((x) => ratings.get(x.p.id)?.potential).filter((x): x is number => x != null);
    return {
      id: t.id,
      name: t.name,
      score: pool.reduce((s2, x) => s2 + x, 0),
      picks: countedPicks,
      avgAge: ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null,
      avgPotential: pots.length ? pots.reduce((a, b) => a + b, 0) / pots.length : null,
      lineTotals: lineTotals(mine.map((x) => ({ id: x.p.id, positions: x.p.positions, score: x.f }))),
    };
  }).sort((x, y) => y.score - x.score);
  // Commish calls: pin a team to a set spot in the future build.
  for (const [team, spot] of Object.entries(FUTURE_PIN)) {
    const i = futureByTeam.findIndex((f) => f.name === team);
    if (i >= 0) futureByTeam.splice(spot - 1, 0, ...futureByTeam.splice(i, 1));
  }
  const futureLineRank = (id: number, l: Line) => {
    const all = futureByTeam.map((f) => f.lineTotals[l]).sort((x, y) => y - x);
    return all.indexOf(futureByTeam.find((f) => f.id === id)!.lineTotals[l]) + 1;
  };

  const byTeam = new Map<number, TeamAnalysis>();
  for (const a of analyses) {
    const rank = order.findIndex((o) => o.team.id === a.team.id) + 1;
    const ls = {} as TeamAnalysis['lineStrength'];
    for (const l of LINES) {
      const all = analyses.map((x) => lineScores.get(x.team.id)![l]).sort((p, q) => q - p);
      const mine = lineScores.get(a.team.id)![l];
      const top = all[0] || 1;
      ls[l] = { score: Math.max(1, Math.round((mine / top) * 20)), rank: all.indexOf(mine) + 1 };
    }
    const proj = projection.get(a.team.id)!;
    const projectedStatus = statusFromRank(proj.rank);
    byTeam.set(a.team.id, {
      ...a, rank, status: a.team.status_override ?? projectedStatus, projectedStatus, projection: proj,
      future: (() => {
        const f = futureByTeam.find((x) => x.id === a.team.id)!;
        return {
          score: Math.round(f.score), rank: futureByTeam.indexOf(f) + 1, avgAge: f.avgAge, avgPotential: f.avgPotential, picks: f.picks,
          lines: Object.fromEntries(LINES.map((l) => [l, futureLineRank(a.team.id, l)])) as Record<Line, number>,
        };
      })(),
      lineStrength: ls,
      premierships: seasons.filter((s) => s.premier_id === a.team.id).map((s) => s.year).sort(),
    });
  }

  const attrs = buildAttrs(players, freeAgents);
  return { teams, players, freeAgents, ownedPct, draftClass, ratings, attrs, byTeam, picks, extraPicks, seasons, ladder: raw.ladder as League['ladder'] };
}

export { primaryLine };
