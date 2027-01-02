'use client';
// Matches tab on a player's profile: every game, what the score was built from, and the sums when you open one.
import { Fragment, useEffect, useRef, useState } from 'react';
import { ClubDot } from '@/components/bits';
import { CLUBS } from '@/lib/clubs';
import { aflSized } from '@/lib/photos';
import { tone } from '@/components/PlayerCard';

export interface LogGame { n: number; rd: string; opp: string; venue: string; score: number; tog: number; k: number; h: number; m: number; t: number; ho: number; ff: number; fa: number; g: number; b: number; q: number[]; heat: string | null }
export interface LogYear { year: number; games: LogGame[] }

/** AFL Fantasy points for each stat. Frees against take 3 off. */
const PARTS: { key: string; label: string; one: string; col: string; pts: (x: LogGame) => number; sum: (x: LogGame) => string }[] = [
  { key: 'k', label: 'Kicks', one: 'kick', col: '#1f6b3a', pts: (x) => x.k * 3, sum: (x) => `${x.k} × 3` },
  { key: 'h', label: 'Handballs', one: 'handball', col: '#8fc27b', pts: (x) => x.h * 2, sum: (x) => `${x.h} × 2` },
  { key: 'm', label: 'Marks', one: 'mark', col: '#c9a24d', pts: (x) => x.m * 3, sum: (x) => `${x.m} × 3` },
  { key: 't', label: 'Tackles', one: 'tackle', col: '#3f7fb5', pts: (x) => x.t * 4, sum: (x) => `${x.t} × 4` },
  { key: 'ho', label: 'Hitouts', one: 'hitout', col: '#7b5ea7', pts: (x) => x.ho, sum: (x) => `${x.ho} × 1` },
  { key: 'g', label: 'Goals', one: 'goal', col: '#151a16', pts: (x) => x.g * 6 + x.b, sum: (x) => [x.g && `${x.g} × 6`, x.b && `${x.b} ${x.b === 1 ? 'behind' : 'behinds'}`].filter(Boolean).join(', ') || '0' },
  { key: 'ff', label: 'Frees', one: 'free', col: '#b8bfb5', pts: (x) => x.ff - x.fa * 3, sum: (x) => `${x.ff} for, ${x.fa} against` },
];
const COLS: [keyof LogGame, string][] = [['k', 'Kicks'], ['h', 'Hballs'], ['m', 'Marks'], ['t', 'Tackles'], ['ho', 'Hitouts'], ['g', 'Goals'], ['b', 'Behinds'], ['ff', 'Frees for'], ['fa', 'Against']];
const Score = ({ v }: { v: number }) => <b className="ml-sc" style={{ background: tone(v)[0], color: tone(v)[1] }}>{v}</b>;

const MapIcon = () => <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true"><ellipse cx="10" cy="8" rx="9" ry="7" fill="#dfe9dc" stroke="#2f5d46" strokeWidth="1.3" /><circle cx="7" cy="7" r="3.6" fill="#f2b705" opacity=".75" /><circle cx="7" cy="7" r="1.8" fill="#d4442a" /></svg>;

/** A game's AFL heat map in a popup, with the games either side a tap away. */
function HeatPop({ games, at, name, onGo, onClose }: { games: LogGame[]; at: number; name: string; onGo: (n: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [bad, setBad] = useState(false);
  const i = games.findIndex((g) => g.n === at), g = games[i], older = games[i + 1], newer = games[i - 1];
  useEffect(() => { setBad(false); }, [at]);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null; box.current?.focus();
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = o; back?.focus?.(); };
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft' && older) onGo(older.n); if (e.key === 'ArrowRight' && newer) onGo(newer.n); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [older, newer, onGo, onClose]);
  return (
    <div className="hm-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="hm-pop" role="dialog" aria-modal="true" aria-labelledby="hm-t" tabIndex={-1} ref={box}>
        <header><h3 id="hm-t">{g.rd} v {CLUBS[g.opp]?.name ?? g.opp}</h3><Score v={g.score} /><button type="button" className="hm-x" onClick={onClose}>Close</button></header>
        {bad ? <p className="pc-note">The AFL has no heat map for this game.</p>
          // eslint-disable-next-line @next/next/no-img-element
          : <img key={g.n} src={aflSized(g.heat!, 640) ?? g.heat!} alt={`${name}'s heat map, ${g.rd} v ${CLUBS[g.opp]?.name ?? g.opp}`} className="pc-heat" onError={() => setBad(true)} />}
        <p className="pc-note">Red is where he spent the most time. His team attacks left to right in the first half; use it for role, not direction.</p>
        <footer>
          <button type="button" disabled={!older} onClick={() => older && onGo(older.n)}>← {older?.rd ?? 'First'}</button>
          <button type="button" disabled={!newer} onClick={() => newer && onGo(newer.n)}>{newer?.rd ?? 'Latest'} →</button>
        </footer>
      </div>
    </div>
  );
}

export function MatchLog({ years, name }: { years: LogYear[]; name: string }) {
  const [year, setYear] = useState(years[0]?.year);
  const [open, setOpen] = useState<number | null>(null);
  const [heat, setHeat] = useState<number | null>(null);
  const y = years.find((x) => x.year === year);
  if (!y) return <section className="pc-card"><p className="pc-note" style={{ fontSize: 14 }}>No AFL games from 2024 on.</p></section>;
  const max = Math.max(100, ...y.games.map((g) => g.score));
  const mapped = y.games.filter((g) => g.heat);
  const mapBtn = (g: LogGame) => g.heat && <button type="button" className="hm-b" aria-label={`Heat map, ${g.rd} v ${g.opp}`} title="Heat map" onClick={(e) => { e.stopPropagation(); setHeat(g.n); }}><MapIcon /></button>;
  const used = PARTS.filter((p) => y.games.some((g) => p.pts(g) > 0));
  const bar = (g: LogGame) => (
    <span className="ml-bar" style={{ width: `${Math.max(2, (Math.max(0, g.score) / max) * 100)}%` }} aria-hidden="true">
      {PARTS.map((p) => p.pts(g) > 0 && <i key={p.key} style={{ background: p.col, flex: p.pts(g) }} />)}
    </span>
  );
  const words = (g: LogGame) => PARTS.filter((p) => p.key !== 'ff' && (g[p.key as keyof LogGame] as number) > 0).map((p) => { const v = g[p.key as keyof LogGame] as number; return `${v} ${p.one}${v === 1 ? '' : 's'}`; }).join(', ');
  const detail = (g: LogGame) => {
    const rows = PARTS.filter((p) => (p.key === 'ff' ? g.ff || g.fa : p.pts(g))), top = Math.max(1, ...rows.map((p) => Math.abs(p.pts(g)))), hasQ = g.q.some((x) => x);
    return (
      <div className="ml-det">
        <div>
          <h4>How he got to {g.score}</h4>
          {rows.map((p) => <div key={p.key} className="ml-ln"><span>{p.label}</span><span className="muted">{p.sum(g)}</span><i style={{ background: p.col, width: `${Math.max(1, (Math.max(0, p.pts(g)) / top) * 100)}%` }} /><b>{p.pts(g) < 0 ? `−${-p.pts(g)}` : p.pts(g)}</b></div>)}
        </div>
        <div>
          {hasQ && <><h4>By quarter</h4><div className="ml-q">{g.q.map((v, i) => <div key={i}><span className="muted">Q{i + 1}</span><b>{v}</b></div>)}</div></>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {g.heat && <img src={aflSized(g.heat, 480) ?? g.heat} alt={`${name}'s heat map, ${g.rd} v ${CLUBS[g.opp]?.name ?? g.opp}`} className="pc-heat ml-heat" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        </div>
      </div>
    );
  };
  return (
    <section className="pc-card ml" aria-label="Matches">
      <div className="ml-top">
        <div className="sp-years" role="group" aria-label="Season">{years.map((x) => <button key={x.year} type="button" aria-pressed={x.year === year} onClick={() => { setYear(x.year); setOpen(null); }}>{x.year}</button>)}</div>
        <div className="ml-key">{used.map((p) => <span key={p.key}><i style={{ background: p.col }} />{p.label}</span>)}</div>
      </div>
      <table className="ml-t">
        <thead><tr><th scope="col">Round</th><th scope="col">Opponent</th><th scope="col">Score</th><th scope="col" className="ml-b">Built from</th>{COLS.map(([k, l]) => <th key={k} scope="col">{l}</th>)}<th scope="col">Time</th>{mapped.length > 0 && <th scope="col">Map</th>}</tr></thead>
        <tbody>
          {y.games.map((g) => {
            const on = open === g.n;
            return (
              <Fragment key={g.n}>
                <tr className={on ? 'on' : undefined} onClick={() => setOpen(on ? null : g.n)}>
                  <td><button type="button" aria-expanded={on} aria-label={`${g.rd} v ${g.opp}, ${g.score}. ${on ? 'Hide' : 'Show'} how it was built`} onClick={(e) => { e.stopPropagation(); setOpen(on ? null : g.n); }}>{g.rd}</button></td>
                  <td><span className="ml-opp"><ClubDot code={g.opp} size={14} />{g.opp}</span></td>
                  <td><Score v={g.score} /></td><td className="ml-b">{bar(g)}</td>
                  {COLS.map(([k]) => <td key={k} className={g[k] ? undefined : 'z'}>{g[k] as number}</td>)}
                  <td className="muted">{g.tog ? `${g.tog}%` : ''}</td>
                  {mapped.length > 0 && <td>{mapBtn(g)}</td>}
                </tr>
                {on && <tr className="ml-x"><td colSpan={COLS.length + 5 + (mapped.length ? 1 : 0)}>{detail(g)}</td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <div className="ml-m">
        {y.games.map((g) => {
          const on = open === g.n;
          return (
            <div key={g.n} className={on ? 'on' : undefined}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : g.n)}>
                <span className="ml-r"><b>{g.rd}</b><span className="ml-opp"><ClubDot code={g.opp} size={14} />{g.opp}</span>{g.tog > 0 && <span className="muted">{g.tog}% time</span>}<Score v={g.score} /></span>
                {bar(g)}
                <span className="muted ml-w">{words(g)}</span>
              </button>
              {mapBtn(g)}
              {on && detail(g)}
            </div>
          );
        })}
      </div>
      {heat != null && mapped.some((g) => g.n === heat) && <HeatPop games={mapped} at={heat} name={name} onGo={setHeat} onClose={() => setHeat(null)} />}
    </section>
  );
}
