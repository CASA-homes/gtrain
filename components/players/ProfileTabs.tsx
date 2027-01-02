'use client';
// Player profile tabs. The tab is kept in the address (?tab=matches) so a link can open the right one.
import { useState, type ReactNode } from 'react';
import { tone } from '@/components/PlayerCard';
import '@/components/league/season.css';
import './profile.css';

export type ProfileTab = 'overview' | 'matches' | 'strengths' | 'career';
const TABS: [ProfileTab, string][] = [['overview', 'Overview'], ['matches', 'Matches'], ['strengths', 'Attributes'], ['career', 'Career']];

export function ProfileTabs({ start, recent, year, ...panels }: { start: ProfileTab; /** every round of his latest season; a round he missed has no score */ recent: { rd: string; opp: string | null; score: number | null }[]; year: number | null } & Record<ProfileTab, ReactNode>) {
  const [tab, setTab] = useState(start);
  const go = (t: ProfileTab) => {
    setTab(t);
    const u = new URL(location.href); u.searchParams.delete('view'); if (t === 'overview') u.searchParams.delete('tab'); else u.searchParams.set('tab', t);
    history.replaceState(history.state, '', u);
  };
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    const t = TABS[(TABS.findIndex(([k]) => k === tab) + d + TABS.length) % TABS.length][0]; go(t); document.getElementById(`pt-${t}`)?.focus();
  };
  return (
    <>
      <div className="pt-tabs" role="tablist" aria-label="Player profile" onKeyDown={key}>
        {TABS.map(([k, l]) => <button key={k} id={`pt-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="pt-panel" tabIndex={tab === k ? 0 : -1} onClick={() => go(k)}>{l}</button>)}
      </div>
      <div id="pt-panel" role="tabpanel" aria-labelledby={`pt-${tab}`} className="pt-panel">
        {tab === 'overview' && recent.length > 0 && (
          <section className="pc-card">
            <h3><span>{year} season</span><small>Played {recent.filter((g) => g.score != null).length} of {recent.length} <button type="button" className="pt-all" onClick={() => go('matches')}>All matches</button></small></h3>
            <div className="pt-szn" style={{ '--n': recent.length } as React.CSSProperties}>{recent.map((g) => g.score == null
              ? <div key={g.rd} className="no"><b aria-label="Didn’t play">–</b><span>&nbsp;</span><small>{g.rd}</small></div>
              : <div key={g.rd}><b style={{ background: tone(g.score)[0], color: tone(g.score)[1] }}>{g.score}</b><span>{g.opp}</span><small>{g.rd}</small></div>)}</div>
          </section>
        )}
        {panels[tab]}
      </div>
    </>
  );
}
