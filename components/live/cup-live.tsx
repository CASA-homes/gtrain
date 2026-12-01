'use client';
// Live Matchups head to head (Knockout Cup in gold, G-Train in green). Both teams slot against slot, one position at a time: a gold break line per position
// carries the line score, who leads, each side's average rating and the projected line totals. Utility is on field;
// emergencies sit underneath, not counting. Tabs: Preview, Live scores, Run home.
// Before 2027 scores exist every player shows his projection (faded). "Test scores" fills in a seeded, simulated
// Saturday night so the live look can be checked now.
import { useMemo, useState } from 'react';
import type { GameOpt } from '@/lib/matchday-data';
import type { MdLineup, MdPlayer, Rules } from '@/lib/matchday';
import { DEFAULT_PARS, baseAverage, matchRating, ratingBasis, ratingPos, type RatingBasis } from '@/lib/match-rating';
import { CLUBS } from '@/lib/clubs';
import { Disc, SquadSheet } from './matchday';
import { rtCol } from './mens';
import { teamScore, type Scoring } from '@/lib/league-scoring';

const A_COL = '#2563c9', B_COL = '#e0780f';
const LINE_NAME: Record<string, string> = { DEF: 'Defence', MID: 'Midfield', RUC: 'Ruck', FWD: 'Forwards', UTIL: 'Utility' };
const PERTH = 'Australia/Perth';
const GAME_MIN = 165;

type Fx = { home: string; away: string; start: string };
type State = 'pre' | 'live' | 'final';
interface Row { p: MdPlayer; slot: string; cap?: 'C' | 'VC'; st: State; score: number | null; proj: number; rating: number | null; when: string; tog?: number | null }

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const timeLabel = (iso: string) => new Date(iso).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: PERTH });

function basisOf(p: MdPlayer, slot: string): RatingBasis {
  const avg = baseAverage({ prevAvg: p.avg ?? null, prevGames: p.avg != null ? 10 : 0, proj: p.proj || null });
  return ratingBasis(avg, ratingPos(slot === 'UTIL' || slot === 'EMG' ? null : (slot as 'DEF' | 'MID' | 'RUC' | 'FWD'), p.pos, DEFAULT_PARS), DEFAULT_PARS);
}

/** Every player's state at `now`. Without test scores nothing has been played yet. Bench slots all land in EMG;
 *  with captains on, the captain's score and projection count double. */
/** A side's live total and projection right now (field players only, captain doubled), for the fixture strip. */
export function sideTotals(l: MdLineup, look: (id: number) => MdPlayer | undefined, fx: Fx[], rules: Rules, scoring?: Scoring): { score: number; proj: number; started: boolean } {
  const lineKeys = rules.slots.filter((x) => !x.bench).map((x) => x.key);
  const benchKeys = rules.slots.filter((x) => x.bench).map((x) => x.key);
  const trimmed: MdLineup = { ...l, slots: Object.fromEntries(rules.slots.map((s) => [s.key, (l.slots[s.key] ?? []).slice(0, s.n)])) };
  const rows = rowsFor(trimmed, look, fx, false, Date.now(), lineKeys, scoring ? benchKeys : [], rules.captain);
  const field = lineKeys.flatMap((k) => rows[k] ?? []);
  const started = field.some((r) => r.st !== 'pre');
  if (rules.key === 'gtrain' && scoring) return { score: leagueTotal(rows, trimmed, rules, scoring, look, 'score'), proj: leagueTotal(rows, trimmed, rules, scoring, look, 'proj'), started };
  return { score: field.reduce((t, r) => t + (r.score ?? 0), 0), proj: field.reduce((t, r) => t + r.proj, 0), started };
}

/** A regular-season total under the league's own scoring settings (League settings): emergencies cover starters who
 *  miss or play under the TOG threshold, and the VC takes the double when the captain doesn't count. Rows carry the
 *  captain's doubled numbers, so they're halved back to his own score first. Before a player's game starts he
 *  counts as playing (0 so far, or his projection), so nobody is covered until the feed says he missed out. */
function leagueTotal(rows: Record<string, Row[]>, l: MdLineup, rules: Rules, s: Scoring, look: (id: number) => MdPlayer | undefined, which: 'score' | 'proj') {
  const by = new Map<number, Row>();
  for (const k of Object.keys(rows)) for (const r of rows[k]) by.set(r.p.id, r);
  const own = (r: Row, v: number) => (r.cap === 'C' ? v / 2 : v);
  return teamScore(rules, s, l, (id) => {
    const r = by.get(id); if (!r) return null;
    const v = which === 'proj' ? r.proj : r.score ?? 0;
    return { pts: own(r, v), tog: r.tog ?? null, played: true };
  }, (id) => look(id)?.pos ?? []).total;
}

function rowsFor(l: MdLineup, look: (id: number) => MdPlayer | undefined, fx: Fx[], test: boolean, now: number, lineKeys: string[], benchKeys: string[], captain: boolean): Record<string, Row[]> {
  const gameOf = (club: string | null) => fx.find((g) => g.home === club || g.away === club);
  const out = Object.fromEntries([...lineKeys, 'EMG'].map((k) => [k, [] as Row[]])) as Record<string, Row[]>;
  for (const slot of [...lineKeys, ...benchKeys]) {
    const k = lineKeys.includes(slot) ? slot : 'EMG';
    for (const id of l.slots[slot] ?? []) {
      const p = look(id); if (!p) continue;
      const g = gameOf(p.club);
      const proj = Math.round(p.proj || p.avg || 0);
      let st: State = 'pre', score: number | null = null, when = g ? timeLabel(g.start) : 'No game';
      if (test && g) {
        const mins = (now - Date.parse(g.start)) / 60e3;
        const r = rng(p.id * 7919 + 5);
        const final = Math.max(8, Math.round(proj * Math.exp(normal(r) * 0.24)));
        if (mins >= GAME_MIN) { st = 'final'; score = final; when = 'Final'; }
        else if (mins > 0) { const f = Math.min(1, mins / GAME_MIN); st = 'live'; score = Math.round(final * f); when = `Live · ${f < .25 ? 'Q1' : f < .5 ? 'Q2' : f < .75 ? 'Q3' : 'Q4'}`; }
      }
      const played = st === 'final' ? 1 : st === 'live' ? Math.min(1, (now - Date.parse(g!.start)) / 60e3 / GAME_MIN) : 0;
      const projNow = st === 'final' ? score! : st === 'live' ? Math.round(score! + proj * (1 - played)) : proj;
      const rating = score != null && played > 0 ? matchRating(score, basisOf(p, k), played) : null;
      const cap = captain && k !== 'EMG' ? (l.c === id ? 'C' : l.vc === id ? 'VC' : undefined) : undefined;
      const x = cap === 'C' ? 2 : 1;
      out[k].push({ p, slot: k, cap, st, score: score == null ? null : score * x, proj: projNow * x, rating, when });
    }
  }
  return out;
}

const sum = (rs: Row[], f: (r: Row) => number) => rs.reduce((t, r) => t + f(r), 0);
const avgRating = (rs: Row[]) => { const xs = rs.filter((r) => r.rating != null).map((r) => r.rating!); return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null; };
const short = (n: string) => { const w = n.split(' '); return w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : n; };

function Card({ r, side, onOpen }: { r: Row; side: 'a' | 'b'; onOpen?: (p: MdPlayer) => void }) {
  const capB = r.cap ? <i className={`cl-cap ${r.cap === 'VC' ? 'vc' : ''}`} title={r.cap === 'C' ? 'Captain: counts double' : 'Vice-captain'}>{r.cap}</i> : null;
  const chip = r.rating != null ? <span className="lv-rt" style={{ borderColor: rtCol(r.rating) }} title="Live match rating">{r.rating.toFixed(1)}</span> : null;
  const sc = <span className={`cl-sc ${r.score == null ? 'proj' : ''} ${(r.score ?? 0) >= 100 ? 'ton' : ''}`} title={r.score == null ? 'Projected' : r.st === 'live' ? `Live · on track for ${r.proj}` : 'Final'}>{r.score ?? r.proj}</span>;
  const who = (
    <span className="cl-who">
      <span className="cl-nm" role="link" tabIndex={0} onClick={(e) => { e.stopPropagation(); onOpen?.(r.p); }} onKeyDown={(e) => { if (e.key === 'Enter') onOpen?.(r.p); }}>{side === 'b' && capB}{short(r.p.name)}{side === 'a' && capB}</span>
      <span className="cl-sub">{side === 'a'
        ? <><span className={r.st === 'live' ? 'cl-live' : ''}>{r.when}</span> · {r.p.club}{r.slot === 'UTIL' ? ' · UTIL' : ''}</>
        : <>{r.p.club}{r.slot === 'UTIL' ? ' · UTIL' : ''} · <span className={r.st === 'live' ? 'cl-live' : ''}>{r.when}</span></>}</span>
    </span>
  );
  const disc = <Disc p={r.p} size={26} />;
  return <div className={`cl-pc lv-pc ${side} ${r.slot === 'UTIL' ? 'util' : ''}`} title={r.p.club ? CLUBS[r.p.club]?.name : undefined}>{side === 'a' ? <>{disc}{who}{chip}{sc}</> : <>{sc}{chip}{who}{disc}</>}</div>;
}

export function CupLive({ game, rules, mine, myName, look, fixtures, onOpen: openProp, theme = 'gold', spectator = false, scoring }: { game: GameOpt; rules: Rules; /** G-Train: the league's scoring settings, so totals follow them */ scoring?: Scoring; mine: MdLineup; myName: string; look: (id: number) => MdPlayer | undefined; fixtures: Fx[]; onOpen?: (p: MdPlayer) => void; theme?: 'gold' | 'green'; /** watching someone else's game: names instead of "you" */ spectator?: boolean }) {
  const lineKeys = rules.slots.filter((x) => !x.bench).map((x) => x.key);
  const benchKeys = rules.slots.filter((x) => x.bench).map((x) => x.key);
  const onFieldN = rules.slots.filter((x) => !x.bench).reduce((t, x) => t + x.n, 0);
  // Men's players always open the men's profile card. Without a handler from the page, the board shows its own.
  const [own, setOwn] = useState<MdPlayer | null>(null);
  const onOpen = openProp ?? setOwn;
  const [view, setView] = useState<'preview' | 'live' | 'home'>('live');
  const [test, setTest] = useState(false);
  // test "now": partway through the round, so some games are done, one is live and the rest are still to come
  const now = useMemo(() => {
    const ts = fixtures.map((f) => Date.parse(f.start)).sort((x, y) => x - y);
    if (!ts.length) return Date.now();
    const i = Math.max(0, Math.floor(ts.length * 0.55));
    return ts[i] + 0.68 * GAME_MIN * 60e3;
  }, [fixtures]);
  const trim = (l: MdLineup): MdLineup => ({ ...l, slots: Object.fromEntries(rules.slots.map((s) => [s.key, (l.slots[s.key] ?? []).slice(0, s.n)])) });
  const A = useMemo(() => rowsFor(trim(mine), look, fixtures, test, now, lineKeys, benchKeys, rules.captain), [mine, look, fixtures, test, now, rules]); // eslint-disable-line react-hooks/exhaustive-deps
  const opp = game.opp;
  const B = useMemo(() => (opp ? rowsFor(trim(opp.lineup), look, fixtures, test, now, lineKeys, benchKeys, rules.captain) : null), [opp, look, fixtures, test, now, rules]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!opp || !B) return <section className="rh-card"><span className="rh-dim">No opponent this round.</span></section>;

  const field = (x: Record<string, Row[]>) => lineKeys.flatMap((k) => x[k] ?? []);
  const league = rules.key === 'gtrain' && scoring;
  const aTot = league ? leagueTotal(A, trim(mine), rules, scoring, look, 'score') : sum(field(A), (r) => r.score ?? 0);
  const bTot = league ? leagueTotal(B, trim(opp.lineup), rules, scoring, look, 'score') : sum(field(B), (r) => r.score ?? 0);
  const aProj = league ? leagueTotal(A, trim(mine), rules, scoring, look, 'proj') : sum(field(A), (r) => r.proj);
  const bProj = league ? leagueTotal(B, trim(opp.lineup), rules, scoring, look, 'proj') : sum(field(B), (r) => r.proj);
  const aLeft = field(A).filter((r) => r.st !== 'final').length, bLeft = field(B).filter((r) => r.st !== 'final').length;
  // uncertainty shrinks as players finish
  const sd = Math.max(8, Math.sqrt(field(A).concat(field(B)).filter((r) => r.st !== 'final').reduce((t, r) => t + (0.24 * r.proj) ** 2, 0)));
  const win = 1 / (1 + Math.exp(-1.702 * ((aProj - bProj) / sd)));
  const started = test;
  const lines = lineKeys.map((k) => {
    const a = sum(A[k], (r) => r.score ?? 0), b = sum(B[k], (r) => r.score ?? 0);
    const pa = sum(A[k], (r) => r.proj), pb = sum(B[k], (r) => r.proj);
    const done = [...A[k], ...B[k]].every((r) => r.st === 'final');
    const lead = started ? Math.sign(a - b) : Math.sign(pa - pb);
    return { k, a, b, pa, pb, done, lead, ar: avgRating(A[k]), br: avgRating(B[k]) };
  });
  const linesA = lines.filter((l) => l.lead > 0).length, linesB = lines.filter((l) => l.lead < 0).length;
  const oppName = opp.name;

  const leftRows = (x: Record<string, Row[]>) => field(x).filter((r) => r.st !== 'final');
  const toCome = (x: Record<string, Row[]>) => sum(leftRows(x), (r) => r.proj - (r.score ?? 0));
  const games = fixtures.map((f) => ({ f, a: leftRows(A).filter((r) => r.p.club === f.home || r.p.club === f.away), b: leftRows(B).filter((r) => r.p.club === f.home || r.p.club === f.away) }))
    .filter((g) => g.a.length || g.b.length).sort((x, y) => Date.parse(x.f.start) - Date.parse(y.f.start));

  return (
    <div className={`cl ${theme}`}>
      <section className="cl-plate">
        <div className="cl-side a">
          <b>{myName}</b>
          <span className="cl-big rh-mono" style={{ color: A_COL }}>{started ? aTot : aProj}</span>
          {started && <span className="rh-dim rh-mono">proj {aProj} · {aLeft} to play</span>}
        </div>
        <div className="cl-mid">
          {theme === 'gold' && <svg className="cl-cup" width="38" height="38" viewBox="0 0 64 64" aria-hidden="true"><path fill="#c9a13a" d="M18 8h28v6h10v6c0 8-6 14-13 15-2 5-6 8-9 9v8h8v6H22v-6h8v-8c-3-1-7-4-9-9C14 34 8 28 8 20v-6h10V8zm-4 12c0 4 2 7 5 8-1-3-1-5-1-8h-4zm36 0h-4c0 3 0 5-1 8 3-1 5-4 5-8z" /></svg>}
          <span className="rh-k cl-gold">{game.label}{theme === 'gold' && game.note ? ` · ${game.note}` : ''}</span>
          <span className="rh-mono cl-odds"><b style={{ color: A_COL }}>{Math.round(win * 100)}%</b> <span className="cl-wc">win chance</span> <b style={{ color: B_COL }}>{Math.round((1 - win) * 100)}%</b></span>
          <span className="cl-wbar" aria-hidden="true"><i style={{ width: `${win * 100}%` }} /></span>
          <span className="rh-dim cl-lines">Lines {started ? 'won' : 'projected'} <b className="rh-mono" style={{ color: A_COL }}>{linesA}</b>–<b className="rh-mono" style={{ color: B_COL }}>{linesB}</b> · {aProj === bProj ? 'level' : `${aProj > bProj ? (spectator ? myName : 'you') : oppName} by ${Math.abs(aProj - bProj)} projected`}</span>
        </div>
        <div className="cl-side b">
          <b>{oppName}</b>
          <span className="cl-big rh-mono" style={{ color: B_COL }}>{started ? bTot : bProj}</span>
          {started && <span className="rh-dim rh-mono">proj {bProj} · {bLeft} to play</span>}
        </div>
      </section>

      <div className="cl-bar">
        <div className="mx-views" role="tablist" aria-label="Matchup view">
          {([['preview', 'Preview'], ['live', 'Live scores'], ['home', 'Run home']] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{label}</button>
          ))}
        </div>
        <label className="cl-test"><input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} /> Test scores</label>
      </div>

      {view === 'live' && (
        <div className="cl-board">
          {lines.map((l) => (
            <div key={l.k}>
              <div className="cl-lhead">
                <span className="cl-rule" />
                <div className="cl-strip">
                  <span className="cl-ln">{LINE_NAME[l.k] ?? l.k}</span>
                  <span className="cl-v rh-mono" style={{ color: A_COL }}>{started ? l.a : l.pa}</span><span className="rh-k">v</span><span className="cl-v rh-mono" style={{ color: B_COL }}>{started ? l.b : l.pb}</span>
                  {started && <span className={`cl-won ${l.lead > 0 ? 'a' : l.lead < 0 ? 'b' : ''} ${l.done ? 'done' : ''}`}>{l.lead === 0 ? 'Level' : l.done ? `${l.lead > 0 ? 'You' : 'They'} won` : `${l.lead > 0 ? 'You' : 'They'} +${Math.abs(l.a - l.b)}`}</span>}
                  {started && <><span className="cl-sep" /><span className="rh-k" style={{ fontSize: 9.5 }}>Rating</span>
                    <span className="cl-chip" style={{ background: l.ar != null ? rtCol(l.ar) : 'var(--rh-2)' }}>{l.ar?.toFixed(1) ?? '–'}</span>
                    <span className="cl-chip" style={{ background: l.br != null ? rtCol(l.br) : 'var(--rh-2)' }}>{l.br?.toFixed(1) ?? '–'}</span>
                    <span className="cl-sep" /><span className="rh-mono rh-dim" style={{ fontSize: 11 }}>proj {l.pa}–{l.pb}</span></>}
                  {!started && <span className="rh-dim" style={{ fontSize: 11.5 }}>projected</span>}
                </div>
                <span className="cl-rule" />
              </div>
              <div className="cl-grp">
                <div className="cl-stack">{A[l.k].map((r) => <Card key={r.p.id} r={r} side="a" onOpen={onOpen} />)}</div>
                <div className="cl-stack">{B[l.k].map((r) => <Card key={r.p.id} r={r} side="b" onOpen={onOpen} />)}</div>
              </div>
            </div>
          ))}
          <div className="cl-lhead emg"><span className="cl-rule" /><div className="cl-strip"><span className="cl-ln">Emergencies</span><span className="rh-dim" style={{ fontSize: 12 }}>only count if a player on field doesn’t play</span></div><span className="cl-rule" /></div>
          <div className="cl-grp cl-emg">
            <div className="cl-stack">{A.EMG.map((r) => <Card key={r.p.id} r={r} side="a" onOpen={onOpen} />)}</div>
            <div className="cl-stack">{B.EMG.map((r) => <Card key={r.p.id} r={r} side="b" onOpen={onOpen} />)}</div>
          </div>
          <span className="rh-dim cl-foot">{onFieldN} on field each: {rules.summary} Line scores and lines won are a way to read the game; it’s decided on total points. Faded numbers are projections for players yet to play.{test ? ' Test scores are simulated.' : ''}{theme === 'green' && game.note ? ` ${game.note}` : ''}</span>
        </div>
      )}

      {view === 'home' && (
        <div className="cl-home">
          <div className="rh-card cl-come">
            <span className="cl-h">Still to come</span>
            <div className="cl-two">
              <div className="a"><span className="rh-k">{myName} · {aLeft} players</span><b className="rh-mono">+{toCome(A)}</b><span className="rh-dim">projected to come</span></div>
              <div className="b"><span className="rh-k">{oppName} · {bLeft} players</span><b className="rh-mono">+{toCome(B)}</b><span className="rh-dim">projected to come</span></div>
            </div>
            {started && (() => {
              const gap = aTot - bTot;
              return <span className="cl-need">{gap > 0
                ? <>{oppName} need <b className="rh-mono">{gap + 1}</b> more to catch {spectator ? myName : 'you'}: {bLeft ? <b>{Math.ceil((gap + 1) / bLeft)} a player</b> : 'and they have nobody left'} from their {bLeft}.</>
                : gap < 0 ? <>{spectator ? `${myName} need` : 'You need'} <b className="rh-mono">{-gap + 1}</b> more: {aLeft ? <b>{Math.ceil((-gap + 1) / aLeft)} a player</b> : 'and nobody is left'} from {spectator ? 'their' : 'your'} {aLeft}.</>
                : <>Dead level.</>}</span>;
            })()}
          </div>
          <div className="rh-card cl-games">
            <span className="cl-h">The games that decide it</span>
            {games.length ? games.map(({ f, a, b }) => (
              <div key={f.start + f.home} className="cl-game">
                <span><b className="rh-mono">{f.home} v {f.away}</b><span className="rh-dim">{timeLabel(f.start)}</span></span>
                <div>{a.map((r) => <span key={r.p.id} className="cl-pill a">{short(r.p.name)} <em className="rh-mono">{r.score != null ? `${r.score} → ${r.proj}` : r.proj}</em></span>)}{b.map((r) => <span key={r.p.id} className="cl-pill b">{short(r.p.name)} <em className="rh-mono">{r.score != null ? `${r.score} → ${r.proj}` : r.proj}</em></span>)}</div>
              </div>
            )) : <span className="rh-dim">Everyone has played.</span>}
          </div>
        </div>
      )}

      {view === 'preview' && (
        <section className="rh-card pv">
          <div className="pv-head"><b style={{ color: A_COL }}>{myName}</b><span className="rh-k">Preview</span><b style={{ color: B_COL }}>{oppName}</b></div>
          {(() => {
            const fA = field(A), fB = field(B);
            const rat = (rs: Row[]) => { const xs = rs.map((r) => r.p.rat).filter((x): x is number => x != null); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–'; };
            const age = (rs: Row[]) => { const xs = rs.map((r) => r.p.age).filter((x): x is number => x != null); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–'; };
            const best = (rs: Row[]) => [...rs].sort((x, y) => y.proj - x.proj)[0];
            const rows: [string, React.ReactNode, React.ReactNode][] = [
              ['Projected', <b key="a" className="rh-mono" style={{ color: A_COL }}>{sum(fA, (r) => r.proj)}</b>, <b key="b" className="rh-mono" style={{ color: B_COL }}>{sum(fB, (r) => r.proj)}</b>],
              ...lines.map((l) => [LINE_NAME[l.k] ?? l.k, <span key="a" className="rh-mono" style={{ fontWeight: l.pa > l.pb ? 800 : 500 }}>{l.pa}</span>, <span key="b" className="rh-mono" style={{ fontWeight: l.pb > l.pa ? 800 : 500 }}>{l.pb}</span>] as [string, React.ReactNode, React.ReactNode]),
              ['Top projected', best(fA) ? `${short(best(fA).p.name)} · ${best(fA).proj}` : '–', best(fB) ? `${short(best(fB).p.name)} · ${best(fB).proj}` : '–'],
              ['Avg rating 2026', rat(fA), rat(fB)],
              ['Avg age', age(fA), age(fB)],
              ['Team', 'Saved', opp.saved ? 'Saved' : 'Not saved: best guess'],
            ];
            return rows.map(([k, x, y]) => <div key={k} className="pv-row"><div className="pv-a">{x}</div><div className="pv-k">{k}</div><div className="pv-b">{y}</div></div>);
          })()}
        </section>
      )}
      {own && <SquadSheet p={own} slot={null} cap={false} vc={false} onClose={() => setOwn(null)} clubName={null} gameName={game.key === 'cup' ? 'Cup' : 'This game'} label={CLUBS[own.club ?? '']?.name ?? 'Player'} />}
    </div>
  );
}
