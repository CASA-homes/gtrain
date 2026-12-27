// League-home checklist until the draft starts. The commish sees the steps to get the league ready (coaches, squads,
// contracts, draft); a coach sees their own steps. Hidden for G-Train and once the draft starts.
// Data: league_setup_status() (supabase/migrations/0125).
import Link from 'next/link';
import { createClient, currentLeagueId } from '@/lib/supabase/server';
import './setup-checklist.css';

type Status = {
  league: string; mode: 'picks' | 'draft' | 'import' | null; clubs: number; coached: number; waiting: number;
  squads_ok: number; squads_in: number; contracted: number; deadline: string | null; keeper_cap: number;
  draft_at: string | null; draft_status: string; draft_open: boolean; is_commish: boolean;
};
type Step = { done: boolean; title: string; sub: string; href?: string; cta?: string; date?: string | null };

const day = (iso: string | null, time = false) => iso
  ? new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'short', ...(time ? { hour: 'numeric', minute: '2-digit' } : {}), timeZone: 'Australia/Perth' })
  : null;

export async function SetupChecklist({ teamId }: { teamId: number }) {
  if ((await currentLeagueId()) === 1) return null;
  const { data } = await (await createClient()).rpc('league_setup_status');
  const s = data as Status | null;
  if (!s || !s.draft_open) return null;
  const deadline = day(s.deadline);
  const draft = day(s.draft_at, true);

  const steps: Step[] = s.is_commish ? [
    { done: true, title: 'Create your league', sub: `${s.league} · ${s.clubs} clubs` },
    { done: !!s.mode, title: 'Choose how squads get filled', sub: s.mode === 'picks' ? 'Coaches pick their own players' : s.mode === 'draft' ? 'Everyone drafts from scratch' : s.mode === 'import' ? 'From a spreadsheet' : 'Pick your own players, draft from scratch or upload a spreadsheet', href: '/league/setup', cta: 'Choose' },
    { done: s.coached >= s.clubs, title: 'Invite your coaches', sub: `${s.coached} of ${s.clubs} clubs have a coach${s.waiting ? ` · ${s.waiting} waiting for you to approve` : ''}`, href: '/league/settings?g=coaches', cta: s.waiting ? `Approve ${s.waiting}` : 'Invite' },
    s.mode === 'draft'
      ? { done: false, title: 'Set your draft order', sub: 'Pick the order, timer and rounds in the draft centre', href: '/draft/centre', cta: 'Draft centre' }
      : s.mode === 'import'
        ? { done: false, title: 'Upload every club’s list', sub: 'One row per player, with their club or coach', href: '/league/import', cta: 'Upload' }
        : { done: s.squads_ok >= s.clubs, title: 'Sign off every squad', sub: `${s.squads_ok} of ${s.clubs} signed off${s.squads_in ? ` · ${s.squads_in} waiting for you` : ''}`, href: '/league/setup', cta: 'Squad board' },
    { done: s.contracted >= s.clubs, title: 'Contracts in by the deadline', date: deadline, sub: `${s.contracted} of ${s.clubs} clubs have signed keepers · each must fit under the $${s.keeper_cap}k keeper cap`, href: '/contracts', cta: 'Contracts' },
  ] : [
    { done: true, title: 'Join the league', sub: s.league },
    ...(s.mode === 'picks' ? [{ done: false, title: 'Pick your squad', sub: 'Tick your players off the AFL list, then submit it to the commish', href: '/league/setup', cta: 'Pick squad' }] : []),
    { done: false, title: 'Sign your keepers', date: deadline, sub: `Contracts in before the deadline, under the $${s.keeper_cap}k keeper cap`, href: `/clubhouse/${teamId}?view=contracts`, cta: 'Contracts' },
    { done: false, title: 'Get ready for the draft', date: draft, sub: 'Line up your picks in the draft centre', href: '/draft/centre', cta: 'Draft centre' },
  ];
  const done = steps.filter((x) => x.done).length;
  const next = steps.findIndex((x) => !x.done);

  return (
    <section className="sc-card" aria-labelledby="sc-h">
      <div className="sc-top">
        <h2 id="sc-h">{s.is_commish ? 'Get your league ready' : 'Get ready for 2027'}</h2>
        <span className="sc-prog">{done} of {steps.length} done</span>
      </div>
      <div className="sc-bar" aria-hidden="true"><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol className="sc-steps">
        {steps.map((x, i) => (
          <li key={x.title} className={x.done ? 'done' : i === next ? 'now' : ''}>
            <span className="sc-ck" aria-hidden="true">{x.done ? '✓' : i + 1}</span>
            <div><b>{x.title}{x.date && <em>{x.date}</em>}</b><small>{x.sub}</small></div>
            {!x.done && x.href ? <Link href={x.href} className={`sc-go ${i === next ? '' : 'alt'}`}>{x.cta}</Link> : <span />}
          </li>
        ))}
      </ol>
      <p className="sc-foot">{draft ? `The draft starts ${draft} (Perth time). ` : ''}This goes away once the draft starts. Not sure what a term means? <Link href="/help#glossary">Glossary</Link>.</p>
    </section>
  );
}
