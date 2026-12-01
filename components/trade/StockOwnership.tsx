'use client';
// Finances › Stock ownership: the club's shares, what it paid, what they're worth and what it would get back today.
import Link from 'next/link';
import { useState } from 'react';
import { ShareSheet, type ShareTarget } from '@/components/trade/ShareSheet';
import { sellReturn, shareRoom, type ShareRules } from '@/lib/shares';

export interface Holding { id: number; name: string; sub: string; qty: number; cost: number; price: number; sold: number; games: number; season: number | null }

const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;
const sg = (n: number) => `${n >= 0 ? '+' : '−'}${kt(Math.abs(n))}`;
type SortKey = 'name' | 'qty' | 'per' | 'price' | 'chg' | 'value' | 'net';
const COLS: { k: SortKey; label: string }[] = [
  { k: 'name', label: 'Player' }, { k: 'qty', label: 'Shares' }, { k: 'per', label: 'Paid a share' }, { k: 'price', label: 'Now' },
  { k: 'chg', label: 'Change' }, { k: 'value', label: 'Value' }, { k: 'net', label: 'Sell today' },
];

export interface HistoryPoint { day: string; profit: number; value: number }

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });

/** Profit over time: market value of what's held, minus what it cost (with fees), plus profit banked from sales. */
function ProfitChart({ points }: { points: HistoryPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  // Start from zero the day before the first trade, so the line shows the climb (or dip) from nothing.
  const pts = points.length ? [{ day: '', profit: 0, value: 0 }, ...points] : [];
  if (pts.length < 2) return null;
  const W = 420, H = 190, P = { l: 8, r: 8, t: 14, b: 14 };
  const ys = pts.map((p) => p.profit);
  const hi = Math.max(0, ...ys), lo = Math.min(0, ...ys), span = hi - lo || 1;
  const x = (i: number) => P.l + (i * (W - P.l - P.r)) / (pts.length - 1);
  const y = (v: number) => P.t + ((hi - v) / span) * (H - P.t - P.b);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.profit).toFixed(1)}`).join(' ');
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const last = pts[pts.length - 1];
  const up = last.profit >= 0;
  const h = hover != null ? pts[hover] : null;
  return (
    <div className="fn-pchart">
      <div className="fn-pchart-h">
        <span>Profit over time</span>
        <b className={(h ?? last).profit >= 0 ? 'up' : 'dn'}>{sg((h ?? last).profit)}</b>
        <em>{h ? (h.day ? fmtDay(h.day) : 'Start') : 'Today'}</em>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Portfolio profit over time, now ${sg(last.profit)}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width * W - P.l) / ((W - P.l - P.r) / (pts.length - 1))); setHover(Math.max(0, Math.min(pts.length - 1, i))); }}>
        <defs>
          <clipPath id="pc-up"><rect x="0" y="0" width={W} height={y(0)} /></clipPath>
          <clipPath id="pc-dn"><rect x="0" y={y(0)} width={W} height={H} /></clipPath>
        </defs>
        <path d={area} fill="#2e8a52" opacity=".14" clipPath="url(#pc-up)" />
        <path d={area} fill="#c8432a" opacity=".14" clipPath="url(#pc-dn)" />
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#9aa39b" strokeDasharray="3 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={line} fill="none" stroke="#2e8a52" strokeWidth="2.2" clipPath="url(#pc-up)" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <path d={line} fill="none" stroke="#c8432a" strokeWidth="2.2" clipPath="url(#pc-dn)" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#151a16" strokeOpacity=".25" vectorEffect="non-scaling-stroke" />}
        <circle cx={x(hover ?? pts.length - 1)} cy={y((h ?? last).profit)} r="4" fill={(h ?? last).profit >= 0 ? '#2e8a52' : '#c8432a'} />
      </svg>
      <div className="fn-pchart-x"><span>{fmtDay(points[0].day)}</span><span className={up ? 'up' : 'dn'}>{up ? 'In profit' : 'Down'} on market value</span><span>Today</span></div>
    </div>
  );
}

export function StockOwnership({ rows, rules, bank, mine, history = [] }: { rows: Holding[]; rules: ShareRules; bank: number; mine: boolean; history?: HistoryPoint[] }) {
  const [sheet, setSheet] = useState<ShareTarget | null>(null);
  // Click a column to sort by it (biggest first; click again to flip). Player sorts A–Z first.
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 } | null>(null);
  const paid = rows.reduce((t, r) => t + r.cost, 0);
  const value = rows.reduce((t, r) => t + r.price * r.qty, 0);
  const back = rows.reduce((t, r) => t + sellReturn(r.price, r.qty, r.qty, r.cost, rules.feePct, rules.taxPct).net, 0);
  const room = shareRoom(bank, paid, rules.limitPct);
  const calc = rows.map((r) => {
    const per = r.cost / r.qty;
    return { r, per, chg: ((r.price - per) / per) * 100, s: sellReturn(r.price, r.qty, r.qty, r.cost, rules.feePct, rules.taxPct) };
  });
  const val = (x: (typeof calc)[number], k: SortKey): number | string =>
    k === 'name' ? x.r.name : k === 'qty' ? x.r.qty : k === 'per' ? x.per : k === 'price' ? x.r.price : k === 'chg' ? x.chg : k === 'value' ? x.r.price * x.r.qty : x.s.net;
  const sorted = sort ? [...calc].sort((a, b) => {
    const va = val(a, sort.k), vb = val(b, sort.k);
    return (typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number)) * sort.dir;
  }) : calc;

  return (
    <>
      <div className="fn-split four">
        <div><span>Portfolio value</span><b>{kt(value)}</b></div>
        <div><span>You paid</span><b>{kt(paid)}</b></div>
        <div><span>Gain</span><b className={value - paid > 0 ? 'up' : value - paid < 0 ? 'dn' : ''}>{sg(value - paid)}</b></div>
        <div><span>If you sold all today, after fees and tax</span><b className={rows.length ? (back - paid >= 0 ? 'up' : 'dn') : ''}>{kt(back)}</b></div>
      </div>
      <div className={history.length > 0 ? 'fn-sbody' : undefined}>
      {history.length > 0 && <ProfitChart points={history} />}
      {rows.length ? (
        <div className="fn-stocks">
          <table>
            <thead><tr>
              {COLS.map((c) => {
                const on = sort?.k === c.k;
                return (
                  <th key={c.k} aria-sort={on ? (sort!.dir === -1 ? 'descending' : 'ascending') : undefined}>
                    <button type="button" className={`fn-sort${on ? ' on' : ''}`} onClick={() => setSort(on ? { k: c.k, dir: sort!.dir === -1 ? 1 : -1 } : { k: c.k, dir: c.k === 'name' ? 1 : -1 })}>
                      {c.label}<i aria-hidden="true">{on ? (sort!.dir === -1 ? '↓' : '↑') : '↕'}</i>
                    </button>
                  </th>
                );
              })}
              {mine && <th aria-label="Sell" />}
            </tr></thead>
            <tbody>
              {sorted.map(({ r, per, chg, s }) => {
                return (
                  <tr key={r.id}>
                    <td><Link href={`/players/${r.id}`}><b>{r.name}</b></Link><small>{r.sub}</small></td>
                    <td>{r.qty} <span className="mut">of {rules.supply}</span></td>
                    <td>{kt(per)}</td>
                    <td>{kt(r.price)}</td>
                    <td className={chg > 0.05 ? 'up' : chg < -0.05 ? 'dn' : ''}>{chg > 0.05 ? '▲' : chg < -0.05 ? '▼' : ''} {Math.abs(chg).toFixed(1)}%</td>
                    <td>{kt(r.price * r.qty)}</td>
                    <td className={s.pl >= 0 ? 'up' : 'dn'}>{kt(s.net)} <small>{sg(s.pl)}</small></td>
                    {mine && <td><button type="button" className="kc-btn small" onClick={() => setSheet({ id: r.id, name: r.name, sub: r.sub, price: r.price, sold: r.sold, mine: r.qty, myCost: r.cost, games: r.games, season: r.season })}>Sell</button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="kc-sub" style={{ margin: '8px 0 0' }}>Shares sell back to the league at the player’s market value, less a {rules.feePct}% fee and {rules.taxPct}% tax on profit. {mine ? `You can invest ${kt(room)} more (${rules.limitPct}% of your KT).` : ''}</p>
        </div>
      ) : (
        <div className="fn-stock-empty">
          <b>No shares yet</b>
          <p>Buy shares in any player with KT: {rules.supply} shares per player, up to {rules.maxClub} per club. A share costs his market value, so it rises and falls with his form. A {rules.feePct}% fee goes to the league when you buy and when you sell, plus {rules.taxPct}% tax on profit. Players are protected until they’ve played {rules.lockGames} games. Up to {rules.limitPct}% of your KT can be in shares.</p>
          <Link href="/market" className="kc-btn small">Browse the player market</Link>
        </div>
      )}
      </div>
      {sheet && <ShareSheet mode="sell" t={sheet} rules={rules} bank={bank} heldCost={paid} onClose={() => setSheet(null)} />}
    </>
  );
}
