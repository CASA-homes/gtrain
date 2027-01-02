import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Bar20, ClubDot, Stars } from '@/components/bits';
import { CLUBS } from '@/lib/clubs';
import { getLeague, CURRENT_SEASON } from '@/lib/data';
import { getRates } from '@/lib/contracts';
import { age, C } from '@/lib/ratings';
import { scoutingReport } from '@/lib/scouting';
import { clubFoil } from '@/lib/holo';
import { Portrait } from '@/components/Portrait';
import { getHoloWeek } from '@/lib/holo-server';
import { careerCurve } from '@/lib/careercurve';
import { CareerCurveChart } from '@/components/CareerCurveChart';
import { DraftProfileCard } from '@/components/DraftProfileCard';
import { draftProfileFor } from '@/lib/draft-profiles';
import { PlayerCard } from '@/components/PlayerCard';
import { playerCard } from '@/lib/player-card';
import { matchLog, seasonRounds } from '@/lib/player-log';
import { extraFor } from '@/lib/player-extra';
import { similarPlayers } from '@/lib/similar';
import { ClubHistory } from '@/components/players/ClubHistory';
import { LikeHim } from '@/components/players/LikeHim';
import { MatchLog } from '@/components/players/MatchLog';
import { ProfileTabs, type ProfileTab } from '@/components/players/ProfileTabs';
import { DRAFTEES } from '@/lib/draft-history';
import { WatchStar } from '@/components/WatchStar';
import { playerSummary } from '@/lib/player-summary';
import { getWatchlist } from '@/lib/watchlist';
import { PlayerContractRow, PlayerOffer } from '@/components/contracts/PlayerContract';
import { SummaryClamp } from '@/components/SummaryClamp';

export default async function PlayerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; tab?: string }> }) {
  const { id } = await params;
  const { view, tab } = await searchParams;
  const [league, watch, rates] = await Promise.all([getLeague(), getWatchlist(), getRates()]);
  const p = league.players.find((x) => x.id === Number(id)) ?? league.freeAgents.find((x) => x.id === Number(id));
  if (!p) {
    // Old free-agent links used 10,000,000 + his Champion Data number; free agents now carry their database id.
    const n = Number(id);
    const moved = n >= 10_000_000 && n < 20_000_000 ? [...league.players, ...league.freeAgents].find((x) => x.dfs_id === `CD_I${n - 10_000_000}`) : null;
    if (moved && moved.id !== n) redirect(`/players/${moved.id}`);
    notFound();
  }
  const holoClub = (await getHoloWeek()).map[p.full_name ?? p.name] ?? null;
  const r = league.ratings.get(p.id)!;
  const attrs = league.attrs.get(p.id);
  const owner = league.teams.find((t) => t.id === p.team_id) ?? null;
  const line = r.line;
  const mv = rates.get(p.id) ?? null;
  const valueRank = league.players.filter((x) => (rates.get(x.id) ?? 0) > (mv ?? 0)).length + 1;
  const a = age(p.birth_date);
  const report = scoutingReport(p, r, attrs);
  const cc = careerCurve(p, league.players, (o) => league.ratings.get(o.id)?.line ?? 'MID', r.potential);
  const drafted = DRAFTEES.find((d) => d.id && d.id === p.dfs_id) ?? null;
  const prof = draftProfileFor(drafted?.y ?? p.draft_year, drafted?.n ?? p.full_name ?? p.name);
  const start: ProfileTab = view === 'draft' ? 'career' : (['matches', 'strengths', 'career'] as const).find((t) => t === tab) ?? 'overview';
  const log = matchLog(p.dfs_id);
  const recent = seasonRounds(log[0]);
  const extra = extraFor(p.dfs_id);
  const like = similarPlayers(p, [...league.players, ...league.freeAgents], rates, (q) => league.ratings.get(q.id)?.line ?? 'MID', (t) => league.teams.find((x) => x.id === t)?.name ?? null);
  const card = playerCard(p, r, league.players, league.ratings);
  const pool26 = [...league.players, ...league.freeAgents].filter((x) => (x.games ?? 0) >= 10 && x.average != null).sort((x, y) => (y.average ?? 0) - (x.average ?? 0));
  const rank26 = pool26.findIndex((x) => x.id === p.id);
  const summary = playerSummary(p, { rank: rank26 >= 0 ? rank26 + 1 : null });
  const LINE_NAME = { DEF: 'defender', MID: 'midfielder', RUC: 'ruck', FWD: 'forward' } as const;

  const profile = [
    ['Average', r.average], ['Ceiling', r.ceiling], ['Floor', r.floor],
    ['Consistency', r.consistency], ['Durability', r.durability], ['Form', r.form],
  ] as const;

  const bio: [string, string][] = [
    ['Age', a != null ? String(a) : '–'],
    ['Height', p.height_cm ? `${p.height_cm}cm` : '–'],
    ['Drafted', p.draft_pick ? `#${p.draft_pick} ’${String(p.draft_year).slice(2)}` : p.draft_year ? `${p.draft_year}` : '–'],
    ['Games', p.career_games != null ? String(p.career_games) : '–'],
    ['Debut', p.debut_year ? String(p.debut_year) : '–'],
    ...(extra?.f === 'L' ? [['Foot', 'Left footer'] as [string, string]] : []),
  ];

  return (
    <div className="wrap">
      <header className="phx one">
        {/* One card: who he is and his numbers on one line. */}
        <div className="phx-main">
          <div className="phx-who">
            <div className="phx-photo" title={holoClub ? `Top scorer for ${holoClub} last round` : undefined}>
              <Portrait club={p.afl_club} size={64} shape="round" no={p.jumper} holo={holoClub ? clubFoil(holoClub) : null} label={p.full_name ?? p.name} />
            </div>
            <div className="phx-id">
              <div className="phx-meta">
                {p.positions.map((pos) => <span key={pos} className="phx-pos"><i style={{ background: C[pos] }} />{pos}</span>)}
                <span className="phx-dot">·</span>
                <span className="phx-club"><ClubDot code={p.afl_club} size={12} />{p.afl_club ? CLUBS[p.afl_club]?.name : '–'}</span>
                <span className="phx-dot">·</span>
                {owner ? <Link href={`/clubhouse/${owner.id}`} className="phx-owner">{owner.name}</Link> : <span><b>Free agent</b>{league.ownedPct.get(p.id) ? ` · ${league.ownedPct.get(p.id)} owned` : ''}</span>}
                {(p.is_keeper || p.is_rookie_keeper) && <span className="phx-tag">{p.is_rookie_keeper ? 'Rookie keeper' : 'Keeper'}</span>}
                {p.status && <span className="phx-tag red">{p.status}</span>}
                {p.list_status && <span className="phx-tag">{p.list_status}</span>}
              </div>
              <h1 className="phx-name">{p.full_name ?? p.name}</h1>
              <div className="phx-bio">
                {bio.map(([k, v]) => <span key={k}>{k === 'Age' ? `${v} yrs` : k === 'Height' || k === 'Foot' ? v : k === 'Drafted' ? `Drafted ${v}` : k === 'Games' ? `${v} games` : `Debut ${v}`}</span>)}
                {prof ? (
                  <Link href={`/players/${p.id}?tab=career#draft`} className="phx-draft">Draft profile</Link>
                ) : null}
              </div>
            </div>
            <div className="phx-acts">
              <WatchStar playerId={p.id} initial={watch.ids.has(p.id)} name={p.full_name ?? p.name} size={20} />
              <PlayerOffer playerId={p.id} ownerTeamId={owner?.id ?? null} name={p.full_name ?? p.name} />
            </div>
          </div>
          <div className="phx-grid">
            <div className="phx-lab">Value</div>
            <div className="phx-cell" title={`Market value: No.${valueRank} of ${league.players.length} in the league`}><b className="phx-lg phx-mv">{mv != null ? `$${mv}k` : '–'}</b><span>Market value · #{valueRank}</span></div>
            <div className="phx-cell"><b className="phx-lg">{p.average != null ? p.average.toFixed(1) : '–'}</b><span>{CURRENT_SEASON} avg · {p.games ?? 0} games</span></div>
            <PlayerContractRow playerId={p.id} ownerTeamId={owner?.id ?? null} />
          </div>
        </div>
      </header>

      <ProfileTabs key={`${p.id}-${start}`} start={start} recent={recent} year={log[0]?.year ?? null}
        overview={<>
          <div className="pt-3">
            <section className="pc-card"><h3>Summary</h3><SummaryClamp paras={summary} /></section>
            {card && <PlayerCard {...card} part="overview" />}
          </div>
      <details className="card sr-acc">
        <summary className="row-between sr-sum" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="h2">Scouting report</h2>
            <span className="pill" style={{ background: C.ink, color: '#fff', padding: '4px 12px' }}>{report.verdict}</span>
            {report.extra.map((v) => <span key={v} className="pill" style={{ background: v === 'Sell now' ? '#b4532a' : 'transparent', color: v === 'Sell now' ? '#fff' : C.ink, border: v === 'Sell now' ? 'none' : `1px solid ${C.ink}`, padding: '3px 11px' }}>{v}</span>)}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {report.tags.map((t) => <span key={t} className="pill" style={{ background: '#eef3ea', color: C.green5, padding: '3px 10px' }}>{t}</span>)}
          </div>
          <span className="sr-chev" aria-hidden="true">▾</span>
        </summary>
        <div className="sr-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 22 }}>
          {([['Play style', report.style], ['Potential', report.potential], ['Fantasy output', report.fantasy], ...(report.health ? [['Body & ceiling', report.health] as const] : []), ...(report.position ? [['Positional value', report.position] as const] : []), ['Outlook', report.outlook]] as const).map(([h, t]) => (
            <div key={h} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="eyebrow">{h}</span>
              <p style={{ margin: 0, lineHeight: 1.55, maxWidth: '62ch' }}>{t}</p>
            </div>
          ))}
        </div>
      </details>
        </>}
        matches={<MatchLog years={log} name={p.full_name ?? p.name} />}
        strengths={<>
          <div className="pt-2 pt-str">
        <section className="pc-card">
          <div className="row-between" style={{ paddingBottom: 8 }}><h2 className="h2">Fantasy profile</h2><span className="mono muted" style={{ fontSize: 11 }}>vs every {line}</span></div>
          <div className="pt-stars"><span>Ability <Stars value={r.valueStars} label="Current ability" /></span><span>Potential <Stars value={r.potential} colour={C.green5} label="Potential" /></span></div>
          {profile.map(([label, v]) => (
            <div key={label} style={{ display: 'grid', gridTemplateColumns: '130px minmax(0, 1fr) 26px', gap: 12, alignItems: 'center', padding: '9px 0', borderTop: '1px solid var(--line)' }}>
              <span>{label}</span>
              <Bar20 value={v} height={14} label={label} />
              <span className="mono" style={{ textAlign: 'right' }}>{v}</span>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>From every {CURRENT_SEASON} game. Floor and ceiling are the average of his worst and best quarter of games; consistency is how little his scores swing. Games under 50% time on ground count against durability only. Durability looks back three seasons (2026 weighted most), so a big injury year still shows.</p>
        </section>
        <section className="pc-card">
          <div className="row-between" style={{ paddingBottom: 8 }}><h2 className="h2">Game attributes</h2><span className="mono muted" style={{ fontSize: 11 }}>{CURRENT_SEASON} · vs the league</span></div>
          {attrs ? <div className="pt-attr">{attrs.map((x) => (
            <div key={x.key} style={{ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr) 26px', gap: 12, alignItems: 'center', padding: '7px 0', borderTop: '1px solid var(--line)' }}>
              <span style={{ display: 'flex', flexDirection: 'column' }}>{x.label}<span className="muted" style={{ fontSize: 11 }}>{x.raw}</span></span>
              <Bar20 value={x.value} height={12} label={x.label} />
              <span className="mono" style={{ textAlign: 'right' }}>{x.value}</span>
            </div>
          ))}</div> : <p className="muted" style={{ fontSize: 13 }}>No AFL games in {CURRENT_SEASON}, so there’s nothing to grade yet.</p>}
        </section>
          </div>
          {card && <PlayerCard {...card} part="strengths" like={like.rows.length ? <LikeHim {...like} name={p.name.split(' ').slice(-1)[0]} avg={p.average} value={mv} /> : null} />}
        </>}
        career={<>
          {card && <PlayerCard {...card} part="career" />}
          <div className={extra?.c?.length ? 'pt-cc' : undefined}>
          {extra?.c?.length ? <ClubHistory spells={extra.c} now={p.list_status ? null : p.afl_club} season={CURRENT_SEASON} pick={p.draft_pick} /> : null}
          <section className="pc-card">
            <h3><span>Career curve</span><small>average by age</small></h3>
            <CareerCurveChart c={cc} lineName={LINE_NAME[line]} name={p.name} />
          </section>
          </div>
          {prof && (
        <section id="draft" className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h2">Draft profile · {prof.year}</h2>
            <span className="mono muted" style={{ fontSize: 12 }}>
              {drafted ? `Taken at pick ${drafted.p} by ${drafted.c}` : p.draft_pick ? `Pick ${p.draft_pick}, ${p.draft_year}` : ''}
            </span>
          </div>
          <DraftProfileCard d={prof} />
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="eyebrow">How he’s turned out</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 24px' }}>
              <span><span className="muted">AFL games </span><b>{p.career_games ?? '–'}</b></span>
              <span><span className="muted">{CURRENT_SEASON} average </span><b>{p.average?.toFixed(1) ?? '–'}</b></span>
              <span><span className="muted">Verdict </span><b>{report.verdict}</b></span>
              <span><span className="muted">Market value </span><b>{mv != null ? `$${mv}k` : '–'}</b></span>
            </div>
          </div>
        </section>
          )}
        </>}
      />
    </div>
  );
}
