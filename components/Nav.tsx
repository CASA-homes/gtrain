'use client';
import Link from 'next/link';
import { KeeperMark, KeeperWordmark } from '@/components/KeeperMark';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PrefetchKind } from 'next/dist/client/components/router-reducer/router-reducer-types';
import { NavSearch } from '@/components/NavSearch';
import { type CommishTodo, NavSettings, type MyLeague } from '@/components/NavSettings';
import { openGuide } from '@/components/guide/open';
import { LeagueSwitch } from '@/components/LeagueSwitch';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Simple line icons (24px grid, stroked) used for the phone menu.
const ICONS: Record<string, React.ReactNode> = {
  clubhouse: <><path d="M3.5 10.5 12 4l8.5 6.5" /><path d="M5.5 9v10.5h13V9" /><path d="M10 19.5v-5h4v5" /></>,
  players: <><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6" /></>,
  market: <><path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5" /><path d="M20 16H5M8.5 12.5 5 16l3.5 3.5" /></>,
  league: <><path d="M7.5 3.5v17M16.5 3.5v17" /><path d="M7.5 7.5h9M7.5 12h9M7.5 16.5h9" /></>,
  rankings: <><path d="M4 20.5h16" /><path d="M9 20.5V9.5h6v11" /><path d="M4.5 20.5v-6h4.5M15 20.5v-8h4.5v8" /><path d="m12 3.6.8 1.6 1.7.2-1.3 1.2.3 1.7-1.5-.8-1.5.8.3-1.7-1.3-1.2 1.7-.2Z" /></>,
  draft: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  live: <><path d="M13.5 3 5.5 13.5h6L10.5 21l8-10.5h-6Z" /></>,
  contracts: <><path d="M7 3.5h7.5L18 7v13.5H7Z" /><path d="M14.5 3.5V7H18" /><path d="M9.5 12h6M9.5 15.5h6" /></>,
  account: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></>,
  signout: <><path d="M14 4.5H6.5v15H14" /><path d="M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5" /></>,
};
const Icon = ({ name }: { name: string }) => (
  <svg className="nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);

const LINKS = [
  { href: '/clubhouse', label: 'Clubhouse', short: 'Club', icon: 'clubhouse' },
  { href: '/players', label: 'Players', short: 'Players', icon: 'players' },
  { href: '/market', label: 'Trademarket', short: 'Trade', icon: 'market' },
  { href: '/league', label: 'League', short: 'League', icon: 'league' },
  { href: '/rankings', label: 'Rankings', short: 'Ranks', icon: 'rankings' },
  { href: '/draft', label: 'Draft', short: 'Draft', icon: 'draft' },
  { href: '/live', label: 'Matchday', short: 'Match', icon: 'live' },
];

type MenuItem = { href: string; label: string; sub: string; also?: string[]; view?: string };
/** Each header section's pages, opened from its button (a dropdown on desktop, a sheet on phones). */
const MENUS: Record<string, (team: number) => MenuItem[]> = {
  '/clubhouse': (t) => [
    { href: `/clubhouse/${t}`, label: 'Clubhouse', sub: 'Your squad, starting 18 and club', view: '' },
    { href: `/clubhouse/${t}?view=picks`, label: 'Picks', sub: 'Your draft picks', view: 'picks' },
    { href: `/clubhouse/${t}?view=contracts`, label: 'Contracts', sub: 'Salaries, years and release clauses', view: 'contracts' },
    { href: `/clubhouse/${t}?view=finances`, label: 'Finances', sub: 'Your KT bank, cap room and history', view: 'finances' },
  ],
  '/market': () => [
    { href: '/market', label: 'League Market', sub: 'Player values, release clauses and free agents', also: ['/market/free-agents', '/market/clauses', '/market/auctions'] },
    { href: '/market/desk', label: 'Trade Desk', sub: 'Make a trade, list a player, plan ahead', also: ['/market/planner', '/market/new', '/market/listings'] },
  ],
  '/league': () => [
    { href: '/league', label: 'League', sub: 'Ladder, results and honours' },
    { href: '/league/bets', label: 'Bets & fines', sub: 'Side bets, fines and the league bank' },
    { href: '/league/rules', label: 'Rules & guide', sub: 'How your league works' },
    { href: '/league#history', label: 'History', sub: 'Premiers, records and rivalries' },
    { href: '/league/settings', label: 'Settings', sub: 'Plan, coaches, dates and rules', also: ['/league/economy'] },
  ],
  '/draft': () => [
    { href: '/draft', label: 'Draft Home', sub: 'League picks and the draft order' },
    { href: '/draft/centre', label: 'Draft Centre', sub: 'Draft room, mid-season and mock drafts', also: ['/draft/msd', '/draft/mock', '/draft/room'] },
    { href: '/draft/history', label: 'Draft Data', sub: 'Past AFL drafts reviewed' },
    { href: '/draft/crystal-ball', label: 'Crystal Ball', sub: 'Prospects and projected boards · add-on' },
  ],
  '/live': () => [
    { href: '/live', label: 'Squad Selector', sub: 'Pick your 18, captain and emergencies' },
    { href: '/live/matchups', label: 'Live Matchups', sub: 'Your game this round, live' },
    { href: '/live/cup', label: 'Knockout Cup', sub: 'Cup fixtures and results' },
    { href: '/live/mini', label: 'Mini Games', sub: 'Quick head-to-head games', also: ['/live/games', '/live/new', '/live/g/'] },
    { href: '/live/comps', label: 'Mini Comps', sub: 'Survivor, Rookie Shield and more' },
    { href: '/live/scores', label: 'Live Scores', sub: 'Every AFL game, live' },
  ],
};
const isOn = (path: string, view: string | null, m: MenuItem) => {
  if (m.view !== undefined) return path.startsWith('/clubhouse/') && (view ?? '') === m.view;
  const base = m.href.split('#')[0];
  if (m.href.includes('#')) return false;
  const exact = ['/live', '/league', '/draft', '/market'].includes(base);
  return (exact ? path === base : path.startsWith(base)) || (m.also ?? []).some((h) => path.startsWith(h));
};

function MenuButton({ link, items, path, view, warm, dot = 0 }: { dot?: number; link: (typeof LINKS)[number]; items: MenuItem[]; path: string; view: string | null; warm: (h: string) => void }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path, view]);
  useEffect(() => { const m = window.matchMedia('(max-width: 640px)'); const f = () => setPhone(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  // Phones: no page scrolling behind the open sheet.
  useEffect(() => { if (!open || !phone) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, [open, phone]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const here = path.startsWith(link.href);
  return (
    <div className="nav-md" ref={ref}>
      <button type="button" className="nav-md-btn" aria-expanded={open} aria-haspopup="true" aria-current={here ? 'page' : undefined}
        onClick={() => setOpen((o) => !o)} onMouseEnter={() => warm(items[0].href)} title={link.label}>
        <Icon name={link.icon} />{dot > 0 && <span className="nav-dot"><span aria-hidden="true">{dot > 9 ? '9+' : dot}</span><span className="sr-only">{dot} trade{dot === 1 ? '' : 's'} waiting on you</span></span>}<span className="nav-label">{link.label} <span aria-hidden="true">▾</span></span><span className="nav-short" aria-hidden="true">{link.short}</span>
      </button>
      {open && (() => {
        const menu = (
          <div className="nav-md-menu" role="menu" aria-label={link.label} ref={menuRef}>
            {phone && <div className="nav-md-head"><b>{link.label}</b><button type="button" onClick={() => setOpen(false)} aria-label="Close menu">✕</button></div>}
            {items.map((m) => {
              const on = isOn(path, view, m);
              return (
                <Link key={m.href} href={m.href} role="menuitem" className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onMouseEnter={() => warm(m.href)} onClick={() => setOpen(false)}>
                  <b>{m.label}</b><small>{m.sub}</small>
                </Link>
              );
            })}
          </div>
        );
        // Phones: a sheet from the bottom of the screen, rendered on the page body so the sticky header can't clip it.
        return phone ? createPortal(<><div className="nav-md-back on" onClick={() => setOpen(false)} aria-hidden="true" />{menu}</>, document.body) : menu;
      })()}
    </div>
  );
}

export function Nav({ myTeamId, shortCode, guest = false, logo, leagues = [], leagueId = 1, siteAdmin = false, todo = [], trades = 0 }: { trades?: number; myTeamId: number; shortCode: string; guest?: boolean; logo?: string | null; leagues?: MyLeague[]; leagueId?: number; siteAdmin?: boolean; todo?: CommishTodo[] }) {
  const path = usePathname();
  const view = useSearchParams().get('view');
  const router = useRouter();
  // Desktop: start loading a page the moment the mouse reaches its tab, so the click lands on a page that's already
  // on its way (dynamic pages otherwise only prefetch their loading skeleton). Phones (no hover) are unaffected.
  const warm = (href: string) => { try { router.prefetch(href, { kind: PrefetchKind.FULL }); } catch { /* best effort */ } };
  return (
    <nav className="nav" aria-label="Keeper HQ">
      <div className="nav-in">
        <Link href="/" className="nav-brand">
          <KeeperMark size={30} tile className="nav-mark" />
          <KeeperWordmark />
        </Link>
        <div className="nav-links">
          {LINKS.map((l) => MENUS[l.href] && !(guest && l.href === '/clubhouse') ? <MenuButton key={l.href} link={l} items={MENUS[l.href](myTeamId)} path={path} view={view} warm={warm} dot={l.href === '/market' ? trades : 0} /> : (
            <Link key={l.href} href={l.href} aria-label={l.label} title={l.label} aria-current={path.startsWith(l.href) ? 'page' : undefined}
              onMouseEnter={() => warm(l.href)} onFocus={() => warm(l.href)}>
              <Icon name={l.icon} /><span className="nav-label">{l.label}</span><span className="nav-short" aria-hidden="true">{l.short}</span>
            </Link>
          ))}
        </div>
        <NavSearch />
        <LeagueSwitch leagues={leagues} current={leagueId} myTeamId={myTeamId} shortCode={shortCode} logo={logo ?? null} guest={guest} />
        <button type="button" className="nset-btn nav-guide" onClick={() => openGuide()} aria-label="Coach’s guide" title="Coach’s guide: contracts, salary cap and KT">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.9" /><path d="M12 17.2v.1" /></svg>
        </button>
        <NavSettings leagues={leagues} current={leagueId} siteAdmin={siteAdmin} todo={todo} />
        <form action="/auth/signout" method="post" className="nav-out">
          <button type="submit" aria-label="Sign out" title="Sign out"><Icon name="signout" /><span className="nav-label">Sign out</span></button>
        </form>
      </div>
    </nav>
  );
}
