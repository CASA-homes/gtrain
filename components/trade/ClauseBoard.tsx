'use client';
// Trademarket › Release clauses: other clubs' players you can buy on their release clause, in the market board's style.
// Pay the clause, offer him a contract, and his club gets 48 hours to keep him on your terms.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ClubDot } from '@/components/bits';
import { nameMatch } from '@/lib/name-search';
import type { ClauseBoardRow } from '@/lib/market-tabs';

type Key = 'n' | 'age' | 'avg' | 'sal' | 'ends' | 'v' | 'clause' | 'ratio';
const POS = ['DEF', 'MID', 'RUC', 'FWD'] as const;
const k$ = (x: number) => `$${x.toLocaleString('en-AU')}k`;
const kt = (x: number) => `${x.toLocaleString('en-AU')} KT`;

export function ClauseBoard({ rows, intro }: { rows: ClauseBoardRow[]; intro: string }) {
  const [pos, setPos] = useState('all');
  const [q, setQ] = useState('');
  const [can, setCan] = useState(false);
  const [sort, setSort] = useState<{ k: Key; asc: boolean }>({ k: 'clause', asc: true });
  const list = useMemo(() => {
    const xs = rows.filter((r) => (pos === 'all' || r.pos.includes(pos)) && (!can || !r.block) && (!q.trim() || nameMatch(q, r.n, r.fn) || r.own.toLowerCase().includes(q.trim().toLowerCase())));
    const { k, asc } = sort;
    const val = (r: ClauseBoardRow) => (k === 'ratio' ? (r.v ? r.clause / r.v : 1e9) : k === 'n' ? r.n : r[k]);
    return xs.sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number);
      return (asc ? c : -c) || a.clause - b.clause;
    });
  }, [rows, pos, q, can, sort]);
  const H = ({ k, children, cls = '', title }: { k: Key; children: React.ReactNode; cls?: string; title?: string }) => {
    const on = sort.k === k;
    return (
      <th className={`${cls}${on ? ' on' : ''}`} aria-sort={on ? (sort.asc ? 'ascending' : 'descending') : 'none'} title={title}>
        <button type="button" onClick={() => setSort(on ? { k, asc: !sort.asc } : { k, asc: k === 'n' || k === 'clause' || k === 'ratio' || k === 'age' || k === 'ends' })}>{children}<span className="mb-ar">{on ? (sort.asc ? '▲' : '▼') : '↕'}</span></button>
      </th>
    );
  };
  return (
    <section className="th-card mb fa" aria-labelledby="cl-h">
      <div className="mb-top">
        <div>
          <h2 id="cl-h">Release clauses</h2>
          <p className="mb-mut">{intro}</p>
        </div>
        <label className="mb-search"><span className="sr-only">Search release clauses</span>
          <input type="search" placeholder="Search a player or club" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <div className="mb-filters">
        <div className="mb-seg" role="group" aria-label="Position">
          <button type="button" className={pos === 'all' ? 'on' : ''} onClick={() => setPos('all')}>All<em>{rows.length}</em></button>
          {POS.map((p) => <button key={p} type="button" className={pos === p ? 'on' : ''} onClick={() => setPos(p)}>{p}</button>)}
        </div>
        <div className="mb-seg" role="group" aria-label="Affordable">
          <button type="button" className={!can ? 'on' : ''} onClick={() => setCan(false)}>Everyone</button>
          <button type="button" className={can ? 'on' : ''} onClick={() => setCan(true)} title="You have the KT, the cap room and a buy left">I can buy now<em>{rows.filter((r) => !r.block).length}</em></button>
        </div>
      </div>
      <div className="mb-wrap">
        <table className="mb-tbl">
          <thead>
            <tr>
              <H k="n" cls="c-pl">Player</H>
              <th className="c-fst">Owner</th>
              <H k="age" cls="r c-age">Age</H>
              <H k="avg" cls="r c-a0" title="2026 average">Avg</H>
              <H k="sal" cls="r c-sal" title="Salary a season">Salary</H>
              <H k="ends" cls="r c-ends">Ends</H>
              <th className="c-tier">Clause type</th>
              <H k="v" cls="r c-d3" title="Market value">Value</H>
              <H k="clause" cls="r c-d3" title="Release clause in KT">Clause</H>
              <H k="ratio" cls="r c-d5" title="Clause per $1k of value: lower is cheaper for what you get">KT / $k</H>
              <th className="c-fa-go" aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.cid}>
                <td className="c-pl">
                  <Link href={`/players/${r.pid}`} className="mb-who">
                    <ClubDot code={r.club} size={18} />
                    <span><b>{r.n}</b><small>{r.pos.join('/')}</small></span>
                  </Link>
                </td>
                <td className="c-fst"><Link href={`/clubhouse/${r.ownId}?view=contracts`}>{r.own}</Link></td>
                <td className="r c-age tn">{r.age ?? '–'}</td>
                <td className="r c-a0 tn">{r.avg != null ? <b>{r.avg.toFixed(1)}</b> : '—'}{r.g ? <small>{r.g}g</small> : null}</td>
                <td className="r c-sal tn">{k$(r.sal)}</td>
                <td className="r c-ends tn">{r.ends}</td>
                <td className="c-tier">{r.tier}</td>
                <td className="r c-d3 tn">{k$(r.v)}</td>
                <td className="r c-d3 tn"><b>{kt(r.clause)}</b></td>
                <td className="r c-d5 tn">{r.v ? Math.round(r.clause / r.v) : '—'}</td>
                <td className="c-fa-go">{r.block ? <span className="mb-mut">{r.block}</span> : <Link href={`/contracts/clause/${r.cid}`} className="mb-sh">Buy</Link>}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={11} className="mb-empty">{rows.length ? 'No players match those filters.' : 'No release clauses on the market right now. Draft day and rookie contracts have no clause; clauses open from the mid-season window.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
