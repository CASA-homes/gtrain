'use client';
// League homepage: the ladder, one round at a time, and the finals. Past seasons sit behind the year switch.
import Link from 'next/link';
import { useState } from 'react';
import { TeamBadge } from '@/components/bits';
import type { ViewMatch, ViewSeason } from '@/lib/season-server';
import './season.css';

export interface SeasonClub { id: number; name: string; short: string; logo: string | null; open?: boolean }
const n = (x: number) => Math.round(x).toLocaleString('en-AU');

export function SeasonPanel({ seasons, clubs, me, commish }: { seasons: ViewSeason[]; clubs: SeasonClub[]; me: number | null; commish: boolean }) {
  const [year, setYear] = useState(seasons[0].year);
  const s = seasons.find((x) => x.year === year) ?? seasons[0];
  const [at, setAt] = useState<Record<number, number>>({});
  const i = (at[year] ?? s.open) - 1, r = s.rounds[i];
  const go = (d: number) => setAt({ ...at, [year]: i + 1 + d });
  const by = new Map(clubs.map((c) => [c.id, c]));
  const Club = ({ id, label, end }: { id: number | null; label?: string; end?: boolean }) => {
    const c = id != null ? by.get(id) : undefined;
    return <span className={`sp-club${end ? ' end' : ''}`}>{c ? <><TeamBadge code={c.short} logo={c.logo} size={26} /><span>{c.name}</span></> : <span className="muted">{label ?? 'To be decided'}</span>}</span>;
  };
  const mine = (m: ViewMatch) => me != null && (m.home === me || m.away === me);
  const rows = s.played ? s.ladder : [...s.ladder].sort((a, b) => Number(!!by.get(a.team)?.open) - Number(!!by.get(b.team)?.open) || (by.get(a.team)?.name ?? '').localeCompare(by.get(b.team)?.name ?? '', 'en-AU', { numeric: true }));
  const list = r ? [...r.matches].sort((a, b) => Number(mine(b)) - Number(mine(a))) : [];
  const hasForm = s.ladder.some((x) => x.form.length), draws = s.ladder.some((x) => x.d);
  return (
    <section className="sp" aria-labelledby="sp-h">
      <div className="sp-top">
        <h2 id="sp-h" className="h2">Season</h2>
        <div className="sp-acts">
          {commish && year === seasons[0].year && <Link href="/league/settings?g=season#season" className="sp-set">Change finals or draw</Link>}
          {seasons.length > 1 && (
            <div className="sp-years" role="group" aria-label="Season">
              {seasons.map((x) => <button key={x.year} type="button" aria-pressed={x.year === year} onClick={() => setYear(x.year)}>{x.year}</button>)}
            </div>
          )}
        </div>
      </div>
      {s.finals.length > 0 && (
        <div className="card sp-card">
          <h3>Finals</h3>
          <div className="sp-fin" style={{ '--w': s.finals.length } as React.CSSProperties}>
            {s.finals.map((w) => (
              <div key={w.title}>
                <h4>{w.title}</h4>
                {w.matches.map((m, k) => {
                  const done = m.hs != null && m.as != null, hw = done && m.hs! >= m.as!;
                  return (
                    <div key={k} className={`sp-ko${w.title === 'Grand final' ? ' gf' : ''}`}>
                      <div className={done && hw ? 'w' : undefined}><Club id={m.home} label={m.label?.[0]} />{done && <b>{n(m.hs!)}</b>}</div>
                      <div className={done && !hw ? 'w' : undefined}><Club id={m.away} label={m.label?.[1]} />{done && <b>{n(m.as!)}</b>}</div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className={`sp-grid${r ? '' : ' one'}`}>
        <div className="card sp-card">
          <div className="sp-h"><h3>Ladder</h3><span className="muted">{s.note}</span></div>
          <table className="sp-lad">
            <thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">W</th><th scope="col">L</th>{draws && <th scope="col">D</th>}<th scope="col" className="wide">For</th><th scope="col" className="wide">Against</th>{hasForm && <th scope="col" className="wide">Last 5</th>}<th scope="col">Pts</th></tr></thead>
            <tbody>
              {rows.map((x, k) => {
                const c = by.get(x.team); if (!c) return null;
                return (
                  <tr key={x.team} className={[x.team === me ? 'me' : '', s.played && s.cut > 0 && k === s.cut ? 'cut' : ''].join(' ').trim() || undefined}>
                    <td className="muted">{s.played ? k + 1 : ''}</td>
                    <td><Link href={`/clubhouse/${x.team}`} className="sp-club"><TeamBadge code={c.short} logo={c.logo} size={26} /><span>{c.name}</span></Link>{c.open && !s.played && <small className="muted">needs a coach</small>}</td>
                    <td>{x.w}</td><td>{x.l}</td>{draws && <td>{x.d}</td>}<td className="wide">{n(x.pf)}</td><td className="wide">{n(x.pa)}</td>
                    {hasForm && <td className="wide"><span className="sp-form" role="img" aria-label={x.form.join(' ')}>{x.form.map((f, q) => <i key={q} className={f} />)}</span></td>}
                    <td><b>{x.pts}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {r && (
          <div className="card sp-card">
            <div className="sp-h">
              <div aria-live="polite"><h3>{r.title}</h3>{r.when && <span className="muted">{r.when}</span>}</div>
              <div className="sp-nav">
                <button type="button" onClick={() => go(-1)} disabled={i <= 0} aria-label="Previous round">‹</button>
                <button type="button" onClick={() => go(1)} disabled={i >= s.rounds.length - 1} aria-label="Next round">›</button>
              </div>
            </div>
            {list.map((m, k) => (
              <div key={k} className={`sp-m${mine(m) ? ' me' : ''}`}>
                <Club id={m.home} label={m.label?.[0]} />
                <span className="sp-s">{m.hs != null && m.as != null ? <><em className={m.hs >= m.as ? 'w' : undefined}>{n(m.hs)}</em> – <em className={m.as >= m.hs ? 'w' : undefined}>{n(m.as)}</em></> : 'v'}</span>
                <Club id={m.away} label={m.label?.[1]} end />
              </div>
            ))}
            {r.bye.map((id) => <div key={id} className={`sp-m bye${id === me ? ' me' : ''}`}><Club id={id} /><span className="muted">Bye</span></div>)}
          </div>
        )}
      </div>
    </section>
  );
}
