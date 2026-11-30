'use client';
// Clubhouse book tabs. A click lights the tab up at once and keeps the page on screen (no loading skeleton) while the
// next tab is fetched; hovering a tab starts fetching it early.
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export type ClubTab = 'squad' | 'picks' | 'contracts' | 'finances';
const ICON: Record<ClubTab, React.ReactNode> = {
  squad: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5" /><circle cx="17" cy="9" r="2.4" /><path d="M16.5 14.6c2.3.3 4 1.9 4.5 4.6" /></>,
  picks: <><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  contracts: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h4" /></>,
  finances: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 15h2" /></>,
};
const LABEL: Record<ClubTab, string> = { squad: 'Clubhouse', picks: 'Picks', contracts: 'Contracts', finances: 'Finances' };

export function ClubTabs({ teamId, tab, badges = {} }: { teamId: number; tab: ClubTab; badges?: Partial<Record<ClubTab, number>> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [want, setWant] = useState<ClubTab | null>(null);
  const href = (t: ClubTab) => (t === 'squad' ? `/clubhouse/${teamId}` : `/clubhouse/${teamId}?view=${t}`);
  const active = pending && want ? want : tab;
  return (
    <nav className={`cb-tabs ${pending ? 'busy' : ''}`} aria-label="Clubhouse view">
      {(Object.keys(LABEL) as ClubTab[]).map((t) => (
        <a key={t} href={href(t)} aria-current={active === t ? 'page' : undefined}
          onMouseEnter={() => router.prefetch(href(t))}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            if (t === tab && !pending) return;
            setWant(t);
            start(() => router.push(href(t), { scroll: false }));
          }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[t]}</svg>
          {LABEL[t]}{(badges[t] ?? 0) > 0 && <em>{badges[t]}</em>}
        </a>
      ))}
    </nav>
  );
}
