import Link from 'next/link';
import { OriginalDraft } from '@/components/OriginalDraft';
import { Chat } from '@/components/Chat';
import { Cup } from '@/components/bits';
import { AllTeamField } from '@/components/AllTeamField';
import { TRADES_2026 } from '@/lib/trades-2026';
import { newsFor } from '@/lib/player-news';
import { best22, LINES } from '@/lib/ratings';
import { getLeague, getMe, CURRENT_SEASON } from '@/lib/data';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import { getLeagueName, leagueTitle } from '@/lib/league-name';
import { postNews, rsvp } from './actions';
import { LeagueHistory } from '@/components/LeagueHistory';
import { getLeagueProfile, isLegacyLeague } from '@/lib/league-scope';
import { CupTables } from '@/components/live/cup';
import { buildCup } from '@/lib/cup-data';
import { CUP_NAME } from '@/lib/cup';
import { MarketMovers } from '@/components/MarketMovers';
import { NextUp, SeasonSchedule, type Milestones } from '@/components/SeasonSchedule';
import { getLeagueRules } from '@/lib/league-rules-server';
import { LeagueBoard } from '@/components/league/LeagueBoard';
import { PlayerNews } from '@/components/league/PlayerNews';
import { seasonViews } from '@/lib/season-server';
import { FillLeague, type JoinAdmin } from '@/components/league/InviteSheet';

export default async function LeaguePage() {
  const legacy = await isLegacyLeague();
  // New leagues: trade highlights come from this league's own approved trades, once squads are locked.
  const sbT = await createClient();
  const { data: lgRow } = legacy ? { data: null } : await sbT.from('leagues').select('setup_mode, squads_locked_at, settings').eq('id', await currentLeagueId()).maybeSingle();
  const settingUp = !legacy && (lgRow as { setup_mode?: string | null; squads_locked_at?: string | null } | null)?.setup_mode === 'picks' && !(lgRow as { squads_locked_at?: string | null } | null)?.squads_locked_at;
  const { data: tq } = legacy || settingUp ? { data: null } : await sbT.from('trades').select('id, team_a, team_b, a_gives, b_gives, created_at, decided_at').eq('league_id', await currentLeagueId()).eq('status', 'approved').order('decided_at', { ascending: false }).limit(20);
  const ownTrades = (tq ?? []) as { id: string; team_a: number; team_b: number; a_gives: string; b_gives: string; created_at: string; decided_at: string | null }[];
  const profile = await getLeagueProfile();
  const [league, me, leagueName, rules] = await Promise.all([getLeague(), getMe(), getLeagueName(), getLeagueRules()]);
  // Commish: the Fill your league panel, until every club has a coach and nobody is waiting.
  const join = me ? ((await sbT.rpc('join_admin')).data as JoinAdmin | null) : null;
  const cup = await buildCup(league, me?.team_id ?? 0);
  const supabase = await createClient();
  const { data: ks } = await supabase.from('kc_settings').select('rookie_lock_at, setup_until, draft_r1_k, draft_r2_k, draft_r3_k, rookie_pct, home_grown_pct, season_cap_k').maybeSingle();
  const kss = ks as { rookie_lock_at: string | null; setup_until: string | null; draft_r1_k: number | null; draft_r2_k: number | null; draft_r3_k: number | null; rookie_pct: number | null; home_grown_pct: number | null; season_cap_k: number | null } | null;
  const { data: dr } = await supabase.from('draft_room').select('starts_at, year').order('year', { ascending: false }).limit(1).maybeSingle();
  const milestones: Milestones = {
    release: kss?.rookie_lock_at ?? null, deadline: kss?.setup_until ?? null, ...rules.dates, draft_at: (dr as { starts_at: string | null } | null)?.starts_at ?? null,
    prices: { r1: kss?.draft_r1_k ?? 30, r2: kss?.draft_r2_k ?? 20, r3: kss?.draft_r3_k ?? 10, rookiePct: kss?.rookie_pct ?? 50, homeGrown: kss?.home_grown_pct ?? 20, cap: kss?.season_cap_k ?? undefined },
  };
  const [{ data: news }, { data: chat }, { data: rsvps }] = await Promise.all([
    supabase.from('news').select('*').order('happens_at', { ascending: true, nullsFirst: false }).limit(8),
    supabase.from('chat_messages').select('id, team_id, body, pinned, created_at').order('created_at', { ascending: false }).limit(60),
    supabase.from('rsvps').select('news_id, answer, user_id'),
  ]);
  const name = (id: number) => league.teams.find((t) => t.id === id)?.name ?? '–';
  const latest = league.seasons[0];
  const flags = league.teams
    .map((t) => ({ t, years: league.seasons.filter((s) => s.premier_id === t.id).map((s) => s.year).sort() }))
    .filter((x) => x.years.length)
    .sort((a, b) => b.years.length - a.years.length);
  // Demo leagues are filled with bots, so nobody there needs a coach.
  const isDemo = !!(lgRow as { settings?: { demo?: unknown } | null } | null)?.settings?.demo;
  const needsCoach = new Set((isDemo ? [] : join?.open ?? []).map((o) => o.id));
  const season = await seasonViews();
  const leagueId = await currentLeagueId();
  // Each side reads as what it got. G-Train's 2026 trades are kept by hand; other leagues use their approved trades.
  const tradeRows = legacy
    ? TRADES_2026.map((t) => ({ date: t.date, a: t.sides[0].team, b: t.sides[1].team, aGets: t.sides[1].gives.join(', '), bGets: t.sides[0].gives.join(', ') }))
    : ownTrades.map((t) => ({ date: new Date(t.decided_at ?? t.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'Australia/Perth' }), a: name(t.team_a), b: name(t.team_b), aGets: t.b_gives, bGets: t.a_gives }));

  // All-G-Train team: best 2026 averages per line (min. 10 games), 5/7/1/5 + 4 bench.
  const allTeam = best22(league.players.filter((p) => (p.games ?? 0) >= 10 && p.average != null));
  const allTeamByCoach = Object.entries(
    [...LINES.flatMap((l) => allTeam.lines[l]), ...allTeam.bench].reduce<Record<string, number>>((acc, p) => { const n = name(p.team_id); acc[n] = (acc[n] ?? 0) + 1; return acc; }, {}),
  ).sort((x, y) => y[1] - x[1]);

  return (
    <div className="wrap">
      <header className="lg-hero" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 32px', alignItems: 'center', justifyContent: 'space-between', padding: '22px 24px', color: 'var(--cream)', borderRadius: 18 }}>
        <div className="lg-title" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ font: '500 12px var(--mono)', letterSpacing: '.14em', textTransform: 'uppercase', color: '#9ccb84' }}>Keeper HQ</span>
          <h1 style={{ font: '900 52px/.95 var(--display)', textTransform: 'uppercase' }}>{leagueTitle(leagueName)}</h1>
          <span className="lg-sub" style={{ color: '#b9c0b8' }}>{legacy ? 10 : league.teams.length} clubs · est. {legacy ? 2022 : profile.founded ?? 2027}</span>
        </div>
        <NextUp m={milestones} />
        <div className="kpis lg-kpis">
          <div className="lg-honours">
            <div className="kpi lg-k" style={{ borderColor: '#333b35' }}><span className="eyebrow" style={{ color: '#b9c0b8' }}>{latest?.year} premiers</span><b>{latest ? name(latest.premier_id) : '–'}<svg className="lg-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e2c46b" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-label="Premiership cup"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M9.5 17h5" /></svg></b></div>
            <div className="kpi lg-k" style={{ borderColor: '#333b35' }}><span className="eyebrow" style={{ color: '#b9c0b8' }}>{latest?.year} wooden spoon</span><b>{latest?.spoon_id ? name(latest.spoon_id) : '–'}<svg className="lg-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c9b28a" strokeWidth="1.9" strokeLinecap="round" aria-label="Wooden spoon"><ellipse cx="15.5" cy="7.5" rx="3.6" ry="4.6" transform="rotate(40 15.5 7.5)" /><path d="M12.6 10.6 4.5 19.5" /></svg></b></div>
          </div>
          <nav className="kpi league-links" style={{ borderColor: '#333b35' }} aria-label="League">
            <Link href="/league/settings">Settings <span aria-hidden>→</span></Link>
            <Link href="#history">History <span aria-hidden>→</span></Link>
            <Link href="/league/bets">Bets &amp; fines <span aria-hidden>→</span></Link>
            <Link href="/league/rules">Rules &amp; guide <span aria-hidden>→</span></Link>
          </nav>
        </div>
      </header>

      <LeagueBoard seasons={season} me={me?.team_id ?? null} commish={!!me?.is_commish}
        clubs={league.teams.map((t) => ({ id: t.id, name: t.name, short: t.short_code, logo: t.logo_url ?? null, open: needsCoach.has(t.id) }))}
        cup={<><CupTables data={cup} /><Link href="/live/cup" className="lb-more">Full {CUP_NAME} →</Link></>}
        invite={join && !isDemo && (join.open.length > 0 || join.requests.length > 0) && (
          <FillLeague popup={String(leagueId)} admin={join} commish={!!me?.is_commish} league={leagueTitle(leagueName)} clubs={league.teams.map((t) => ({ id: t.id, name: t.name, short_code: t.short_code }))} />
        )}
        playerNews={<PlayerNews items={newsFor(legacy)} players={[...league.players, ...league.freeAgents].map((p) => ({ id: p.id, name: p.name, afl_club: p.afl_club ?? null }))} />}
        trades={tradeRows.length ? (
          <div className="lb-list">{tradeRows.map((t, i) => (
            <div key={i} className="lb-t"><p><b>{t.a}</b> get {t.aGets}</p><p><b>{t.b}</b> get {t.bGets}</p><time>{t.date}</time></div>
          ))}</div>
        ) : <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>{settingUp ? 'Trades show here once squads are locked.' : 'No trades yet.'}</p>}
        leagueNews={<>
          {(news ?? []).map((n) => {
            const d = n.happens_at ? new Date(n.happens_at) : null;
            const going = (rsvps ?? []).filter((r) => r.news_id === n.id && r.answer === 'yes').length;
            const mine = (rsvps ?? []).find((r) => r.news_id === n.id && r.user_id === me?.user_id)?.answer;
            return (
              <article key={n.id} className="lb-n">
                <b>{n.title}</b>
                <p>{[d?.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' }), n.location, n.details].filter(Boolean).join(' · ')}</p>
                {d && (
                  <div className="lb-rsvp">
                    {(['yes', 'maybe', 'no'] as const).map((ans) => (
                      <form key={ans} action={rsvp.bind(null, n.id, ans)}>
                        <button type="submit" className="btn" aria-pressed={mine === ans} style={mine === ans ? { background: 'var(--ink)', color: '#fff', borderColor: 'var(--ink)' } : undefined}>{ans === 'yes' ? 'In' : ans === 'maybe' ? 'Maybe' : 'Out'}</button>
                      </form>
                    ))}
                    <span>{going} going</span>
                  </div>
                )}
              </article>
            );
          })}
          {!news?.length && <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>Nothing posted yet.</p>}
          {me?.is_commish && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13, minHeight: 32, alignContent: 'center' }}>Post news</summary>
              <form action={postNews} style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>Type</span>
                  <select name="kind" className="input">{['Draft day', 'Deadline', 'Catch-up', 'Market', 'News'].map((k) => <option key={k}>{k}</option>)}</select></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>Title</span><input name="title" required className="input" /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>When</span><input name="happens_at" type="datetime-local" className="input" /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>Where</span><input name="location" className="input" /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>Details</span><input name="details" className="input" /></label>
                <button type="submit" className="btn dark" style={{ justifySelf: 'start' }}>Post</button>
              </form>
            </details>
          )}
        </>}
      />
      <SeasonSchedule m={milestones} />
      <MarketMovers />

      <div className="split" style={{ gap: 22 }}>
        {/* Left: honour roll, flags */}
        <div style={{ flex: '1 1 280px', minWidth: 0, maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="h2" style={{ fontSize: 18 }}>Honour roll</h2>
            <div className="table-box">
              <table className="squad" style={{ fontSize: 13 }}>
                <thead><tr><th>Year</th><th>Premier</th><th>Runner-up</th><th>Spoon</th></tr></thead>
                <tbody>
                  {league.seasons.map((s) => (
                    <tr key={s.year}>
                      <td className="mono" style={{ padding: '6px 8px' }}>{s.year}</td>
                      <td style={{ fontWeight: 600, padding: '6px 8px' }}>{name(s.premier_id)}</td>
                      <td className="muted" style={{ padding: '6px 8px' }}>{name(s.runner_up_id)}</td>
                      <td className="muted" style={{ padding: '6px 8px' }}>{name(s.spoon_id)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 className="h2" style={{ fontSize: 18, marginBottom: 6 }}>Flags</h2>
            {flags.map(({ t, years }) => (
              <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderTop: '1px solid var(--line)', fontSize: 14 }}>
                <Link href={`/clubhouse/${t.id}`} style={{ color: 'inherit', fontWeight: 500, textDecoration: 'none' }}>{t.name}</Link>
                <span style={{ display: 'inline-flex', gap: 4 }}>{years.map((y) => <Cup key={y} size={16} year={y} />)}</span>
              </div>
            ))}
          </section>
        </div>

        {/* Middle: chat */}
        <div style={{ flex: '999 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="h2" style={{ fontSize: 20 }}>Chat</h2>
            {me && <Chat initial={(chat ?? []).reverse()} teams={league.teams} myTeamId={me.team_id} readOnly={!!me.is_guest} />}
          </section>
        </div>

        {/* Right: the All-G-Train team */}
        <div style={{ flex: '1 1 340px', minWidth: 0, maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="row-between" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: 6 }}>
              <div>
                <span className="eyebrow">Best average on each line · min. 10 games</span>
                <h2 className="h2" style={{ fontSize: 22 }}>All-{leagueName} team {CURRENT_SEASON}</h2>
              </div>
              <span className="muted" style={{ fontSize: 13 }}>
                18 on the ground total <b style={{ color: 'var(--ink)' }}>{Math.round(LINES.flatMap((l) => allTeam.lines[l]).reduce((s2, p) => s2 + (p.average ?? 0), 0)).toLocaleString()}</b>
              </span>
            </div>
            <AllTeamField lines={allTeam.lines} bench={allTeam.bench} ownerOf={(p) => name(p.team_id)} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12 }} className="muted">
              {allTeamByCoach.map(([t, n]) => <span key={t}><b style={{ color: 'var(--ink)' }}>{n}</b> {t}</span>)}
            </div>
          </section>
        </div>
      </div>
      {legacy && <OriginalDraft />}
      <div id="history" style={{ scrollMarginTop: 72 }} />
      {legacy ? <LeagueHistory teams={league.teams} myTeamName={league.teams.find((t) => t.id === me?.team_id)?.name ?? null} />
        : <section id="history" className="card" style={{ padding: 18 }}><h2 className="h2">League history</h2><p className="muted" style={{ margin: '6px 0 0' }}>Head-to-heads, records and rivalries build here as your league plays its games.</p></section>}
    </div>
  );
}
