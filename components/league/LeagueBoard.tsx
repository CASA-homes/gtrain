'use client';
// Top of the League page. Left: the ladder and cup tables behind tabs. Right: this round's games, then league
// news. Below, across the page: one row of player news, then league trades. The year switch moves the ladder and the round together.
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { TeamBadge } from '@/components/bits';
import type { ViewMatch, ViewSeason } from '@/lib/season-server';
import './season.css';

export interface SeasonClub { id: number; name: string; short: string; logo: string | null; open?: boolean }
type Tab = 'ladder' | 'finals' | 'cup';
const n = (x: number) => Math.round(x).toLocaleString('en-AU');

export function LeagueBoard({ seasons, clubs, me, commish, cup, invite, playerNews, trades, leagueNews }: {
  seasons: ViewSeason[]; clubs: SeasonClub[]; me: number | null; commish: boolean;
  cup: ReactNode; invite: ReactNode; playerNews: ReactNode; trades: ReactNode; leagueNews: ReactNode;
}) {
  const [year, setYear] = useState(seasons[0].year);
  const [tab, setTab] = useState<Tab>('ladder');
  const [at, setAt] = useState<Record<number, number>>({});
  const s = seasons.find((x) => x.year === year) ?? seasons[0], now = year === seasons[0].year;
  const i = (at[year] ?? s.open) - 1, r = s.rounds[i];
  const go = (d: number) => setAt({ ...at, [year]: i + 1 + d });
  const by = new Map(clubs.map((c) => [c.id, c]));
  const tabs: [Tab, string][] = [['ladder', 'Ladder'], ...(s.finals.length ? [['finals', 'Finals'] as [Tab, string]] : []), ...(now ? [['cup', 'Cup'] as [Tab, string]] : [])];
  const on = tabs.some(([k]) => k === tab) ? tab : 'ladder';
  const club = (id: number | null, label?: string, end?: boolean) => {
    const c = id != null ? by.get(id) : undefined;
    return <span className={`sp-club${end ? ' end' : ''}`}>{c ? <><TeamBadge code={c.short} logo={c.logo} size={22} /><span>{c.name}</span></> : <span className="muted">{label ?? 'To be decided'}</span>}</span>;
  };
  const mine = (m: ViewMatch) => me != null && (m.home === me || m.away === me);
  const rows = s.played ? s.ladder : [...s.ladder].sort((a, b) => Number(!!by.get(a.team)?.open) - Number(!!by.get(b.team)?.open) || (by.get(a.team)?.name ?? '').localeCompare(by.get(b.team)?.name ?? '', 'en-AU', { numeric: true }));
  const list = r ? [...r.matches].sort((a, b) => Number(mine(b)) - Number(mine(a))) : [];
  const hasForm = s.ladder.some((x) => x.form.length), draws = s.ladder.some((x) => x.d);

  return (
    <div className="lb">
      <div className="lb-l">
        <section className="card sp-card lb-tables" aria-label="Ladder and cup">
          <div className="sp-h">
            <div className="lb-tabs" role="tablist" aria-label="Tables">
              {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={on === k} onClick={() => setTab(k)}>{l}</button>)}
            </div>
            <div className="sp-acts">
              {now && invite}
              {seasons.length > 1 && (
                <div className="sp-years" role="group" aria-label="Season">
                  {seasons.map((x) => <button key={x.year} type="button" aria-pressed={x.year === year} onClick={() => setYear(x.year)}>{x.year}</button>)}
                </div>
              )}
            </div>
          </div>
          {on === 'cup' && <div className="lb-cup">{cup}</div>}
          {on === 'ladder' && (
            <>
              <table className="sp-lad">
                <thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">W</th><th scope="col">L</th>{draws && <th scope="col">D</th>}<th scope="col" className="wide">For</th><th scope="col" className="wide">Against</th>{hasForm && <th scope="col" className="wide">Last 5</th>}<th scope="col">Pts</th></tr></thead>
                <tbody>
                  {rows.map((x, k) => {
                    const c = by.get(x.team); if (!c) return null;
                    return (
                      <tr key={x.team} className={[x.team === me ? 'me' : '', s.played && s.cut > 0 && k === s.cut ? 'cut' : ''].join(' ').trim() || undefined}>
                        <td className="muted">{s.played ? k + 1 : ''}</td>
                        <td><Link href={`/clubhouse/${x.team}`} className="sp-club"><TeamBadge code={c.short} logo={c.logo} size={22} /><span>{c.name}</span></Link>{c.open && !s.played && <small className="muted">needs a coach</small>}</td>
                        <td>{x.w}</td><td>{x.l}</td>{draws && <td>{x.d}</td>}<td className="wide">{n(x.pf)}</td><td className="wide">{n(x.pa)}</td>
                        {hasForm && <td className="wide"><span className="sp-form" role="img" aria-label={x.form.join(' ')}>{x.form.map((f, q) => <i key={q} className={f} />)}</span></td>}
                        <td><b>{x.pts}</b></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="lb-foot muted"><span>{s.note}</span>{commish && now && <Link href="/league/settings?g=season#season">Change finals or draw</Link>}</p>
            </>
          )}
          {on === 'finals' && (
            <div className="sp-fin" style={{ '--w': s.finals.length } as React.CSSProperties}>
              {s.finals.map((w) => (
                <div key={w.title}>
                  <h4>{w.title}</h4>
                  {w.matches.map((m, k) => {
                    const done = m.hs != null && m.as != null, hw = done && m.hs! >= m.as!;
                    return (
                      <div key={k} className={`sp-ko${w.title === 'Grand final' ? ' gf' : ''}`}>
                        <div className={done && hw ? 'w' : undefined}>{club(m.home, m.label?.[0])}{done && <b>{n(m.hs!)}</b>}</div>
                        <div className={done && !hw ? 'w' : undefined}>{club(m.away, m.label?.[1])}{done && <b>{n(m.as!)}</b>}</div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="lb-r">
        {r && (
          <section className="card sp-card lb-round" aria-label="Round">
            <div className="sp-h">
              <div aria-live="polite"><h3>{r.title}</h3>{r.when && <span className="muted">{r.when}</span>}</div>
              <div className="sp-nav">
                <button type="button" onClick={() => go(-1)} disabled={i <= 0} aria-label="Previous round">‹</button>
                <button type="button" onClick={() => go(1)} disabled={i >= s.rounds.length - 1} aria-label="Next round">›</button>
              </div>
            </div>
            {list.map((m, k) => (
              <div key={k} className={`sp-m${mine(m) ? ' me' : ''}`}>
                {club(m.home, m.label?.[0])}
                <span className="sp-s">{m.hs != null && m.as != null ? <><em className={m.hs >= m.as ? 'w' : undefined}>{n(m.hs)}</em> – <em className={m.as >= m.hs ? 'w' : undefined}>{n(m.as)}</em></> : 'v'}</span>
                {club(m.away, m.label?.[1], true)}
              </div>
            ))}
            {r.bye.map((id) => <div key={id} className={`sp-m bye${id === me ? ' me' : ''}`}>{club(id)}<span className="muted">Bye</span></div>)}
          </section>
        )}
        <section className="card sp-card lb-ln" aria-labelledby="ln-h"><h3 id="ln-h">League news</h3>{leagueNews}</section>
      </div>
      <section className="card sp-card lb-pn" aria-labelledby="pn-h"><h3 id="pn-h">Player news</h3>{playerNews}</section>
      <section className="card sp-card lb-tr" aria-labelledby="tr-h"><h3 id="tr-h">League trades</h3>{trades}</section>
    </div>
  );
}
