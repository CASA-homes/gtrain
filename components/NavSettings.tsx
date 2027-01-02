'use client';
// Header settings cog: commish alerts, theme, profile, this league, notifications, sign out. Leagues live in LeagueSwitch.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { openGuide } from '@/components/guide/open';
import { PushToggle } from '@/components/PushToggle';

export type MyLeague = { id: number; name: string; is_commish: boolean };
/** Something waiting on the commish (commish_todo): shown as a red dot on the cog and a list at the top of the menu. */
export type CommishTodo = { kind: string; n: number; label: string; href: string };

export function NavSettings({ leagues, current, siteAdmin = false, todo = [] }: { leagues: MyLeague[]; current: number; siteAdmin?: boolean; todo?: CommishTodo[] }) {
  const waiting = todo.reduce((t, x) => t + x.n, 0);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setDark(document.documentElement.classList.contains('theme-dark')); }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const setTheme = (d: boolean) => {
    setDark(d);
    document.documentElement.classList.toggle('theme-dark', d);
    try { localStorage.setItem('khq_theme', d ? 'dark' : 'light'); } catch { /* private mode */ }
  };
  const here = leagues.find((l) => l.id === current);
  return (
    <div className="nset" ref={ref}>
      <button type="button" className="nset-btn" aria-label={waiting ? `Settings, ${waiting} thing${waiting === 1 ? '' : 's'} need you` : 'Settings'} title={waiting ? `${waiting} thing${waiting === 1 ? '' : 's'} need you` : 'Settings'} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
        {waiting > 0 && <span className="nset-dot" aria-hidden="true">{waiting > 9 ? '9+' : waiting}</span>}
      </button>
      {open && (
        <div className="nset-menu" role="menu">
          {todo.length > 0 && (
            <div className="nset-sec nset-todo">
              <span className="nset-h">Needs you</span>
              {todo.map((t) => (
                <Link key={t.kind} href={t.href} className="nset-row" onClick={() => setOpen(false)}><b><i className="nset-tdot" aria-hidden="true" />{t.label}</b><span>Open</span></Link>
              ))}
            </div>
          )}
          <div className="nset-sec">
            <span className="nset-h">Theme</span>
            <div className="nset-seg" role="radiogroup" aria-label="Theme">
              <button type="button" role="radio" aria-checked={!dark} className={!dark ? 'on' : ''} onClick={() => setTheme(false)}>Light</button>
              <button type="button" role="radio" aria-checked={dark} className={dark ? 'on' : ''} onClick={() => setTheme(true)}>Dark</button>
            </div>
          </div>
          <div className="nset-sec">
            <Link href="/account" className="nset-row" onClick={() => setOpen(false)}><b>Profile</b><span>Details, app, delete account</span></Link>
            <Link href="/league" className="nset-row" onClick={() => setOpen(false)}><b>My league</b><span>{here?.name ?? 'League'}{here?.is_commish ? ' · commish' : ''}</span></Link>
            {here && <Link href="/league/settings?g=coaches&invite=1" className="nset-row" onClick={() => setOpen(false)}><b>Invite a coach</b><span>League code and link</span></Link>}
            {here?.is_commish && <Link href="/league/settings" className="nset-row" onClick={() => setOpen(false)}><b>League settings</b><span>Coaches, dates, rules</span></Link>}
            <Link href="/membership" className="nset-row" onClick={() => setOpen(false)}><b>Membership</b><span>Your league’s plan and your add-ons</span></Link>
            <button type="button" className="nset-row" onClick={() => { setOpen(false); openGuide(); }}><b>Coach’s guide</b><span>Contracts, salary cap, KT</span></button>
            <Link href="/help" className="nset-row" onClick={() => setOpen(false)}><b>Help and glossary</b><span>FAQs, what every term means</span></Link>
            {siteAdmin && <Link href="/admin" className="nset-row" onClick={() => setOpen(false)}><b>Site admin</b><span>Every league, users, health</span></Link>}
          </div>
          <PushToggle />
          <form action="/auth/signout" method="post" className="nset-sec">
            <button type="submit" className="nset-row"><b>Sign out</b><span /></button>
          </form>
        </div>
      )}
    </div>
  );
}
