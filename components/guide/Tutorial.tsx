'use client';
// The start-of-game tutorial, as a popup: season's over, deals run out, one keeper spot left, so you sign Lawson
// Humphries. The coach picks the length and the release clause himself and sees the price move, signs, and reads the
// finished contract. Nothing here touches the league. Opens once by itself; the guide replays it.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ClubDot } from '@/components/bits';
import { gClause, gk, gkt, gPrice, type GTier, type GuideRules } from '@/lib/guide';
import { openGuide, TUTORIAL_EVENT, TUTORIAL_KEY } from './open';
import './guide.css';

// Real numbers from the end of the 2026 season.
const LH = { name: 'Lawson Humphries', club: 'GEE', pos: 'DEF', age: 23, value: 43, start: 32, avg: 82.6, hist: [['2024', 72.2], ['2025', 69.5], ['2026', 81.0]] as [string, number][],
  path: [31.5, 31.2, 32.4, 31.3, 32.9, 33, 35, 35.8, 35.7, 37.4, 37.4, 40.5, 40.7, 40.8, 42.1, 40.5, 41.1, 43.3, 43.8, 42.3, 42.6, 43.5, 44.4, 42.5, 43.1] };
const MH = { start: 24, now: 59 };
const SIGNED: [string, string, string, number, number][] = [['Bailey Smith', 'GEE', 'MID', 95, 3], ['Noah Anderson', 'GCS', 'MID', 75, 4], ['Tim English', 'WBD', 'RUC', 65, 2], ['Shai Bolton', 'FRE', 'MID', 51, 3]];
const FREE: [string, string, string, number][] = [['Lawson Humphries', 'GEE', 'DEF', 43], ['Darcy Wilmot', 'BRL', 'DEF', 43], ['Cooper Lord', 'CAR', 'MID', 30]];
const ROOM = 70;
const TIERS: { k: GTier; n: string }[] = [{ k: 'standard', n: 'Standard clause' }, { k: 'high', n: 'High clause' }, { k: 'none', n: 'No clause' }];
const yrs = (n: number) => `${n} year${n === 1 ? '' : 's'}`;

function Curve({ v }: { v: number[] }) {
  const lo = Math.min(...v) - 2, hi = Math.max(...v) + 2, W = 240, H = 66;
  const pt = v.map((y, i) => [(i / (v.length - 1)) * (W - 8) + 4, H - 4 - ((y - lo) / (hi - lo)) * (H - 10)]);
  const d = pt.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [ex, ey] = pt[pt.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="tu-curve" role="img" aria-label="His value climbed through 2026">
      <path d={`${d}L${ex} ${H}L4 ${H}Z`} className="f" /><path d={d} className="l" /><circle cx={ex} cy={ey} r="3.6" />
    </svg>
  );
}

export function Tutorial({ rules: r, auto, club }: { rules: GuideRules; auto: boolean; club: string | null }) {
  const [i, setI] = useState<number | null>(null);
  const [years, setYears] = useState(1);
  const [tier, setTier] = useState<GTier>('standard');
  const box = useRef<HTMLDivElement>(null);
  const maxY = Math.max(1, Math.min(5, r.maxYears));

  useEffect(() => { if (!auto) return; try { if (!localStorage.getItem(TUTORIAL_KEY)) setI(0); } catch { /* storage off: don't nag */ } }, [auto]);
  useEffect(() => { const o = () => { setYears(1); setTier('standard'); setI(0); }; window.addEventListener(TUTORIAL_EVENT, o); return () => window.removeEventListener(TUTORIAL_EVENT, o); }, []);
  const close = useCallback(() => { setI(null); try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch { /* storage off */ } }, []);
  const on = i != null;
  useEffect(() => {
    if (!on) return;
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = o; window.removeEventListener('keydown', esc); };
  }, [on, close]);
  useEffect(() => { box.current?.focus(); box.current?.querySelector('.tu-main')?.scrollTo(0, 0); }, [i]);
  if (i == null) return null;

  const price = gPrice(r, LH.value, years, tier), clause = gClause(r, LH.value, tier);
  const used = r.keeperCap - ROOM, end = r.season + years - 1, last = r.season - 1;
  const one = gPrice(r, LH.value, 1, tier), total = r.keepers;
  const CapLine = ({ add }: { add: number }) => (
    <div className="tu-cap">
      <div><span>Keeper cap</span><b>{gk(used + add)} <small>of {gk(r.keeperCap)}</small></b></div>
      <i><u style={{ width: `${(used / r.keeperCap) * 100}%` }} /><u className="new" style={{ width: `${(add / r.keeperCap) * 100}%` }} /></i>
    </div>
  );

  const steps: { t: string; body: ReactNode; art: ReactNode; next: string }[] = [
    {
      t: 'The season’s over. Here’s your clubhouse.',
      body: <p>This is where you run your list. In a keeper league your players come with you to next year, but only if they’re <b>under contract</b>. You’ve signed {total - 1} of your {total} keepers so far.</p>,
      art: (
        <div className="tu-card">
          <div className="tu-h"><b>{club ?? 'Your club'}</b><span>End of {last}</span></div>
          {SIGNED.map(([n, c, p, k, y]) => <div key={n} className="tu-row"><ClubDot code={c} size={20} /><span className="tx"><b>{n}</b><small>{p}</small></span><em>{gk(k)}</em><i className="tu-tag ok">{yrs(y)} left</i></div>)}
          <div className="tu-more">+ {total - 1 - SIGNED.length} more signed</div>
        </div>
      ), next: 'Next',
    },
    {
      t: 'Some of your deals have run out.',
      body: <p>These three are now <b>free agents</b>. Re-sign them and they stay. Leave them and they go, and any rival can pick them up.</p>,
      art: (
        <div className="tu-card">
          <div className="tu-h"><b>Free agents</b><span>Contracts expired</span></div>
          {FREE.map(([n, c, p, k]) => <div key={n} className="tu-row"><ClubDot code={c} size={20} /><span className="tx"><b>{n}</b><small>{p}</small></span><em>{gk(k)}</em><i className="tu-tag red">Expired</i></div>)}
        </div>
      ), next: 'Next',
    },
    {
      t: 'You’ve got room for one more.',
      body: <p>One keeper spot left, and <b>{gk(ROOM)}</b> left under your salary cap. That’s enough for Lawson Humphries: a solid young defender, not a star yet. Let’s make him an offer.</p>,
      art: (
        <div className="tu-card">
          <div className="tu-two"><div><span>Keepers</span><b>{total - 1} <small>of {total}</small></b></div><div><span>Cap room</span><b className="up">{gk(ROOM)}</b></div></div>
          <CapLine add={0} />
          <div className="tu-row pick"><ClubDot code={LH.club} size={24} /><span className="tx"><b>{LH.name}</b><small>{LH.pos} · {LH.age} · averaged {LH.avg}</small></span><em>{gk(LH.value)}</em></div>
        </div>
      ), next: 'Offer him a contract',
    },
    {
      t: `Lawson is worth ${gk(LH.value)} a year.`,
      body: <p>That’s his <b>market value</b>, and every offer starts from it. It moves after every game he plays. Four things drive it:</p>,
      art: (
        <div className="tu-card">
          <div className="tu-val"><div><span>Value now</span><b>{gk(LH.value)}</b><small className="up">▲ from {gk(LH.start)} at the start of {last}</small></div><Curve v={LH.path} /></div>
          <div className="tu-facts">
            <div><b>Current average</b><span>His last 30 games, ranked against every player. He averaged {LH.avg} this year.</span></div>
            <div><b>Trajectory</b><span>His newest 10 games count for more, so a rising player climbs quickly.</span></div>
            <div><b>History</b><span>{LH.hist.map(([y, a]) => `${Math.round(a)} in ${y}`).join(', ')}. One hot month won’t double his price.</span></div>
            <div><b>Age and games</b><span>He’s {LH.age}. Value eases off from 30, and players with few games start low.</span></div>
          </div>
        </div>
      ), next: 'Choose his contract',
    },
    {
      t: 'How long do you back him for?',
      body: <p>Tap each length. <b>One year is the dearest. {yrs(maxY)} is the cheapest</b>, and the price is locked for the whole deal, even if he becomes a star.</p>,
      art: (
        <div className="tu-card">
          <div className="tu-len" role="radiogroup" aria-label="Contract length">
            {Array.from({ length: maxY }, (_, n) => n + 1).map((y) => {
              const p = gPrice(r, LH.value, y);
              return <button key={y} type="button" role="radio" aria-checked={years === y} onClick={() => setYears(y)}><em>{gk(p)}</em><i style={{ height: `${(p / gPrice(r, LH.value, 1)) * 76}px` }} /><b>{y}</b><small>yr{y > 1 ? 's' : ''}</small></button>;
            })}
          </div>
          <div className="tu-say"><b>{yrs(years)} at {gk(gPrice(r, LH.value, years))} a year.</b> {years === 1 ? 'Full flexibility, but you pay extra, and next year you pay whatever he’s worth then.' : years < 4 ? `Locked until the end of ${end}.` : `Saves ${gk(gPrice(r, LH.value, 1) - gPrice(r, LH.value, years))} a year on a one-year deal. The risk: if he goes backwards, you’re still paying until ${end}.`}</div>
        </div>
      ), next: `Go with ${yrs(years)}`,
    },
    {
      t: 'Can a rival take him?',
      body: <p>A <b>release clause</b> is the price, in KT, a rival has to pay to go after him. It’s set by his value, and climbs if he does. The harder he is to poach, the more salary he costs you.</p>,
      art: (
        <div className="tu-card">
          <div className="tu-tiers" role="radiogroup" aria-label="Release clause">
            {TIERS.map(({ k, n }) => {
              const c = gClause(r, LH.value, k);
              return (
                <button key={k} type="button" role="radio" aria-checked={tier === k} onClick={() => setTier(k)}>
                  <span><b>{n}</b><small>{k === 'none' ? 'Nobody can poach him, at any price' : `A rival needs ${gkt(c!)} to go after him`}</small></span>
                  <em>{gk(gPrice(r, LH.value, years, k))}<small>{k === 'standard' ? 'no extra' : `+${k === 'high' ? r.highPrem : r.nonePrem}%`}</small></em>
                </button>
              );
            })}
          </div>
          <div className="tu-say">{tier === 'none' ? <><b>Locked away.</b> You pay {gk(price - gPrice(r, LH.value, years))} a year more, and he can’t be poached for as long as the deal runs.</> : <><b>If a rival pays it</b>, you get 48 hours to keep him by matching their offer{r.retain > 0 ? ` and paying ${r.retain}% of the clause (${gkt((clause! * r.retain) / 100)})` : ''}. Let him go and the KT is yours{r.levy > 0 ? `, less a ${r.levy}% league levy` : ''}.</>}</div>
        </div>
      ), next: 'Review the offer',
    },
    {
      t: 'Ready to sign?',
      body: <p>Here’s your offer. He takes your last keeper spot and fits under your cap.</p>,
      art: (
        <div className="tu-card">
          <dl className="tu-dl">
            <div><dt>Player</dt><dd>{LH.name}</dd></div>
            <div><dt>Length</dt><dd>{yrs(years)}, to the end of {end}</dd></div>
            <div><dt>Salary</dt><dd>{gk(price)} a year</dd></div>
            <div><dt>Release clause</dt><dd>{clause == null ? 'None' : gkt(clause)}</dd></div>
          </dl>
          <CapLine add={price} />
        </div>
      ), next: 'Sign Lawson Humphries',
    },
    {
      t: 'Signed. Here’s his contract.',
      body: <p>{years > 1 ? <>He costs you <b>{gk(price)} a year until {end}</b>, whatever he goes on to average.</> : <>He’s yours for <b>{r.season} at {gk(price)}</b>. After that you’re negotiating at whatever he’s worth by then.</>} That’s the heart of Keeper HQ: back a player before everyone else does.</p>,
      art: (
        <>
          <div className="tu-card tu-deal">
            <div className="tu-row"><ClubDot code={LH.club} size={28} /><span className="tx"><b>{LH.name}</b><small>{LH.pos} · {club ?? 'Your club'}</small></span><i className="tu-tag ok">Signed ✓</i></div>
            <div className="tu-two three"><div><span>Salary</span><b>{gk(price)}</b></div><div><span>Years</span><b>{r.season === end ? end : `${r.season}–${String(end).slice(2)}`}</b></div><div><span>Clause</span><b>{clause == null ? 'None' : gkt(clause)}</b></div></div>
            <div className="tu-two"><div><span>Keepers</span><b>{total} <small>of {total}</small></b></div><div><span>Cap room left</span><b>{gk(ROOM - price)}</b></div></div>
          </div>
          <div className="tu-pay">
            <span>When it pays off</span>
            <p><b>Max Hall</b> averaged 66 in 2025 and was worth {gk(MH.start)}. He averaged 94 in 2026. Sign him for 4 years before that season and he costs <b>{gk(gPrice(r, MH.start, 4))} a year</b>. The same deal now costs <b>{gk(gPrice(r, MH.now, 4))}</b>.</p>
          </div>
        </>
      ), next: 'Go to my club',
    },
  ];
  const st = steps[i], end_ = i === steps.length - 1;
  return (
    <div className="tu-bg">
      <div className="tu" role="dialog" aria-modal="true" aria-labelledby="tu-t" tabIndex={-1} ref={box}>
        <div className="tu-top">
          <span className="tu-dots" role="img" aria-label={`Step ${i + 1} of ${steps.length}`}>{steps.map((_, n) => <i key={n} className={n <= i ? 'on' : ''} />)}</span>
          <button type="button" className="tu-skip" onClick={close}>{end_ ? 'Close' : 'Skip tutorial'}</button>
        </div>
        <div className="tu-main">
          <h2 id="tu-t">{st.t}</h2>
          {st.body}
          {st.art}
          {(i === 4 || i === 5) && years > 1 && i === 5 && tier !== 'standard' && price < one && <p className="tu-note">Still {gk(one - price)} a year cheaper than the same protection on a one-year deal.</p>}
        </div>
        <div className="tu-foot">
          {i > 0 && !end_ && <button type="button" className="tu-btn" onClick={() => setI(i - 1)}>Back</button>}
          {end_ && <button type="button" className="tu-btn" onClick={() => { close(); openGuide('contracts'); }}>Open the guide</button>}
          <button type="button" className="tu-btn go" onClick={() => (end_ ? close() : setI(i + 1))}>{st.next}</button>
        </div>
      </div>
    </div>
  );
}
