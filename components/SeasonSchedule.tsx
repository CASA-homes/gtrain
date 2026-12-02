// League page: the keeper year on one bar, like the salary cap bar. Months along the bottom, brackets for the
// off-season and season, pins for every key date and the mid-season window as a band. Below it, every date with a
// plain-English note; tap one to see exactly what happens on that day (contracts, free agency, who can move).
// 2027 AFL dates (AFL): Round 1 Wed 17 Mar, home and away ends Sun 30 Aug (round 24), Grand Final Sun 3 Oct.
// League dates come from League settings (rules.dates); the contract deadline from the contracts settings.
import Link from 'next/link';
import type { ReactNode } from 'react';

export const D = (s: string) => new Date(`${s}T12:00:00+08:00`).getTime();
const START = D('2026-11-01'), END = D('2027-10-31');
const SEASON = { start: '2027-03-17', end: '2027-08-30' };
/** The commish's milestone dates (League settings). Anything missing falls back to the defaults. */
export interface Milestones {
  release?: string | null; draft_day?: string; mid_open?: string; mid_close?: string; fa_day?: string;
  preseason_open?: string; preseason_close?: string;
  /** draft room start (ISO timestamp), wins over draft_day */
  draft_at?: string | null;
  /** contract deadline (kc_settings.setup_until, ISO timestamp) */
  deadline?: string | null;
  /** draft day prices and the home-grown discount, for the explanations */
  prices?: { r1: number; r2: number; r3: number; rookiePct: number; homeGrown: number; cap?: number } | null;
}
export type ScheduleKey = { key: string; label: string; date: string; end?: string; tone: string; note?: string; detail?: ReactNode[] };

const perthDay = (iso: string) => new Date(new Date(iso).getTime() + 8 * 3600e3).toISOString().slice(0, 10);
const addDays = (s: string, n: number) => new Date(D(s) + n * 86400000 + 8 * 3600e3).toISOString().slice(0, 10);
const k$ = (n: number) => `$${n}k`;

export const scheduleKeys = (m: Milestones = {}): ScheduleKey[] => {
  const p = m.prices ?? { r1: 30, r2: 20, r3: 10, rookiePct: 50, homeGrown: 20 };
  const rk = (n: number) => k$(Math.max(5, Math.ceil((n * p.rookiePct) / 100)));
  const midOpen = m.mid_open ?? '2027-06-01', midClose = m.mid_close ?? '2027-06-14';
  // Draft day comes from the draft room when it's scheduled; the contract deadline is one month before it unless the
  // commish picked another date. The pre-season window closes on the deadline.
  const draft = m.draft_at ? perthDay(m.draft_at) : m.draft_day ?? '2027-03-03';
  const deadline = m.deadline ? perthDay(m.deadline) : addDays(draft, -30);
  const mid0 = D(midOpen), mid1 = D(midClose);
  const msd = addDays(midOpen, Math.max(0, Math.floor((mid1 - mid0) / 86400000 / 2) - 3));
  const keys: ScheduleKey[] = [
    { key: 'pre', label: 'Pre-season window opens', date: m.preseason_open ?? '2026-11-01', end: deadline, tone: '#6b7a6e', note: 'Window runs to the contract deadline',
      detail: ['The off-season window. Release clauses move players straight away (his club still gets 48 hours to keep him).',
        'Players on a list without a contract for the new season can be offered for by any club until the deadline; their club accepts, matches, or signs them first.',
        'Player and pick trades happen any time of year, window or not.'] },
    { key: 'deadline', label: 'Contract deadline', date: deadline, tone: '#c2462a', note: 'Window closes · last day to sign, delist or set your rookie slot',
      detail: ['The pre-season window closes. Last day to sign your keepers or delist anyone.',
        'Your rookie slot (one player with 10 or fewer games whose salary doesn’t count this season) has to be set by today. It locks with the deadline.',
        'Contracts run to today. Anyone on your list without a contract for the new season goes into the draft pool.',
        'Players who agreed to join another club (after the mid-season window, or poached in the pre-season window) move today.',
        'Then a month to research the draft pool. Player and pick trades still go ahead.'] },
    { key: 'draft', label: 'Draft day', date: draft, tone: '#1f3a5c', note: 'Every pick signs a draft day contract',
      detail: [
        <><b>Rookie contract</b> (new to an AFL list this year): round 1 {rk(p.r1)}, round 2 {rk(p.r2)}, round 3 on {rk(p.r3)}. No release clause, safe all season.</>,
        <><b>Redraft contract</b> (everyone else): round 1 {k$(p.r1)}, round 2 {k$(p.r2)}, round 3 on {k$(p.r3)}. No release clause until the mid-season window.</>,
        'Both run to next year’s contract deadline and the salary is locked. The draft room shows each club’s cap room and what its next pick costs.',
      ] },
    { key: 'r1', label: 'Season starts', date: SEASON.start, tone: '#2e6b47', note: 'Round 1' },
    { key: 'remind', label: 'Redraft reminder', date: addDays(midOpen, -7), tone: '#b07a2a', note: '7 days to sign redraft players',
      detail: ['Your list manager reminds you 7 days, 48 hours and 24 hours before the window opens, naming every redraft player you haven’t signed.',
        `Sign him from his contract row on a fresh contract to the end of the season: market value less ${p.homeGrown}% home-grown, your choice of clause, no 12-month lock. Extend him later to keep him beyond this season.`] },
    { key: 'mid', label: 'Mid-season window', date: midOpen, end: midClose, tone: '#8a6a1f', note: 'Free Agent Day · players move straight away',
      detail: [
        <><b>Opens {fmt(midOpen)} (Free Agent Day):</b> every redraft player not signed becomes a free agent. Rookie contracts aren’t affected.</>,
        'Rival clubs offer at least his market value (no discount), to the end of the season or longer, and can add KT or picks as a sweetener. They need room under the cap.',
        'His club chooses: accept the offer it likes (he moves straight away, the KT fee goes to his old club), or match any offer at its terms to keep him.',
        'Every new offer gives his club 48 hours. If they do nothing, the best offer signs him.',
        'While no offers are on the table, his club can still sign him to the end of the season with the home-grown discount.',
        'The mid-season draft runs in the middle week of the window.',
        <><b>Closes {fmt(midClose)} (end of day):</b> players stop moving mid-season.</>,
      ] },
    { key: 'msd', label: 'Mid-season draft', date: msd, tone: '#5a4a1a', note: 'Middle week of the window · drop 3, pick 3',
      detail: ['Each club drops 3 players and picks 3 from the pool in a short draft.'] },
    { key: 'midclose', label: 'After the window', date: addDays(midClose, 1), tone: '#a88a3a', note: 'Nobody moves until the contract deadline',
      detail: ['Free agents nobody poached stay at their club.', 'Clubs can still lodge offers, but nobody moves until the contract deadline.',
        'His club can sign him (home-grown discount, while no offers are on the table), accept or match any time up to the contract deadline.'] },
    { key: 'end', label: 'Last home-and-away round', date: SEASON.end, tone: '#151a17', note: 'Round 24 · contracts keep running',
      detail: ['The season ends, but contracts don’t: every contract runs to the contract deadline.', 'Extend players you want to keep beyond that before the deadline (home-grown discount, plus the extension premium and fee).'] },
    { key: 'gf', label: 'Grand final', date: '2027-10-03', tone: '#c9a227' },
  ];
  return keys.sort((a, b) => a.date.localeCompare(b.date));
};

const pos = (s: string | number) => ((typeof s === 'number' ? s : D(s)) - START) / (END - START) * 100;
export const fmt = (s: string) => new Date(`${s}T12:00:00+08:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
const fmtLong = (s: string) => new Date(`${s}T12:00:00+08:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

export function SeasonSchedule({ m }: { m?: Milestones } = {}) {
  const KEY = scheduleKeys(m);
  const MID = { start: m?.mid_open ?? '2027-06-01', end: m?.mid_close ?? '2027-06-14' };
  const now = Date.now();
  const today = Math.min(100, Math.max(0, pos(now)));
  const months = Array.from({ length: 12 }, (_, i) => new Date(2026, 10 + i, 1));
  const next = KEY.find((k) => D(k.date) > now);
  const days = (s: string) => Math.ceil((D(s) - now) / 86400000);
  const kd = (k: string) => KEY.find((x) => x.key === k)?.date ?? '2027-02-17';
  const firstDl = kd('deadline');
  const phase = now < D(firstDl) ? 'Off-season · signings and trades open'
    : now < D(kd('draft')) ? 'Deadline passed · draft day next'
    : now < D(SEASON.start) ? 'Pre-season · draft done'
    : now < D(SEASON.end) ? (now >= D(MID.start) && now < D(MID.end) + 86400000 ? 'Mid-season window open · players move now' : '2027 season in progress')
    : now < D('2027-10-03') ? 'Finals' : 'Off-season · 2027 season complete';
  const seg = (a: string | number, b: string | number) => ({ left: `${pos(a)}%`, width: `${pos(b) - pos(a)}%` });
  return (
    <section className="ss card" aria-labelledby="ss-h">
      <div className="ss-head">
        <div className="ss-title"><h2 id="ss-h">Season schedule <span className="mm-eyebrow">2027</span></h2><span className="ss-now"><i />{phase}</span></div>
        <span className="ss-next">{next && <><b>{days(next.date)} days</b> to {next.label.toLowerCase()} · </>}<Link href="/league/rules">Rules</Link></span>
      </div>

      <div className="ss-chart" aria-hidden="true">
        <div className="ss-brk">
          <span className="ss-b off" style={seg(START, firstDl)}><em>Off-season</em></span>
          <span className="ss-b on" style={seg(SEASON.start, SEASON.end)}><em>Season · 24 rounds</em></span>
          <span className="ss-b fin" style={seg(SEASON.end, '2027-10-03')}><em>Finals</em></span>
        </div>
        <div className="ss-bar">
          <i className="ss-off" style={seg(START, SEASON.start)} />
          <i className="ss-pre" style={seg(firstDl, SEASON.start)} />
          <i className="ss-on" style={seg(SEASON.start, SEASON.end)} />
          <i className="ss-mid" style={seg(MID.start, addDays(MID.end, 1))} />
          <i className="ss-fin" style={seg(SEASON.end, '2027-10-03')} />
          <i className="ss-off" style={seg('2027-10-03', END)} />
          {KEY.filter((k) => k.key !== 'mid' && k.key !== 'midclose').map((k) => <s key={k.key} style={{ left: `${pos(k.date)}%`, background: k.tone }} />)}
          <b className="ss-today" style={{ left: `${today}%` }}><span>Today</span></b>
        </div>
        <div className="ss-midlab" style={{ left: `${pos(MID.start)}%` }}>Mid-season window</div>
        <div className="ss-months">{months.map((mo) => <span key={mo.toISOString()}>{mo.toLocaleDateString('en-AU', { month: 'narrow' })}</span>)}</div>
      </div>

      <ol className="ss-keys">
        {KEY.map((k) => {
          const past = D(k.end ?? k.date) + (k.end ? 86400000 : 0) < now;
          const live = k.end && now >= D(k.date) && now < D(k.end) + 86400000;
          const body = (
            <>
              <i style={{ background: k.tone }} />
              <span><b>{k.label}{live && <em className="ss-live">Open now</em>}</b>{k.note && <small>{k.note}</small>}</span>
              <em>{k.end ? `${fmt(k.date)}–${fmt(k.end)}` : fmt(k.date)}</em>
            </>
          );
          return (
            <li key={k.key} className={[past ? 'past' : '', k === next ? 'next' : '', k.detail ? 'has' : ''].join(' ').trim() || undefined}>
              {k.detail ? (
                <details>
                  <summary>{body}</summary>
                  <div className="ss-what">
                    <span className="ss-when">{k.end ? `${fmtLong(k.date)} to ${fmtLong(k.end)} (Perth)` : `${fmtLong(k.date)} (Perth)`}</span>
                    <ul>{k.detail.map((d, i) => <li key={i}>{d}</li>)}</ul>
                  </div>
                </details>
              ) : <div className="ss-row">{body}</div>}
            </li>
          );
        })}
      </ol>
      <p className="ss-foot">Tap a date to see what happens. Every rule, with examples, is on the <Link href="/league/rules">Rules page</Link>.</p>
    </section>
  );
}

/** League banner: the next three key dates with a countdown. */
export function NextUp({ m }: { m?: Milestones } = {}) {
  const KEY = scheduleKeys(m).filter((k) => k.key !== 'midclose');
  const now = Date.now();
  const up = KEY.filter((k) => D(k.date) > now).slice(0, 3);
  if (!up.length) return null;
  return (
    <div className="lg-next" aria-label="Next up">
      <span className="lg-next-h">Next up</span>
      <div className="lg-next-row">
        {up.map((k, i) => {
          const d = Math.ceil((D(k.date) - now) / 86400000);
          return (
            <div key={k.key} className={`lg-nx${i === 0 ? ' first' : ''}`} style={{ ['--tone' as string]: k.tone }}>
              <b>{d}<small> day{d === 1 ? '' : 's'}</small></b>
              <span>{k.label}</span>
              <em>{fmt(k.date)}{k.note ? ` · ${k.note}` : ''}</em>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Default key dates (no league overrides). */
export const KEY: ScheduleKey[] = scheduleKeys();
