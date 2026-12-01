'use client';
import { useEffect, useRef, useState } from 'react';
import { KeeperMark, KeeperWordmark } from '@/components/KeeperMark';
import { createClient } from '@/lib/supabase/client';
import { startDemo } from '@/app/actions/demo';
import './demo-launch.css';

const LINES = ['Signing 330 players to contracts', 'Replaying the 2025 and 2026 seasons', 'Posting the 2027 draft', 'Pricing the share market', 'Opening the transfer window'];

export function DemoLaunch() {
  const [line, setLine] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const ran = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setLine((l) => Math.min(l + 1, LINES.length - 1)), 1100);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      const sb = createClient();
      const { data: { session } } = await sb.auth.getSession();
      if (!session) {
        const { error } = await sb.auth.signInAnonymously();
        if (error) { setErr('The demo isn’t available right now. Try again in a few minutes.'); return; }
      }
      const r = await startDemo();
      if (!r.ok) { setErr(r.error); return; }
      window.location.replace(`/clubhouse/${r.teamId}`);
    })().catch(() => setErr('Something went wrong setting up the demo. Refresh to try again.'));
  }, []);
  return (
    <main className="dl">
      <div className="dl-card">
        <div className="dl-lock"><KeeperMark size={34} /><KeeperWordmark /></div>
        <h1>Building your demo league</h1>
        <p className="dl-sub">Ten clubs, two seasons in. You coach one of them.</p>
        {err ? <p className="dl-err" role="alert">{err} <a href="/auth/demo">Try again</a></p> : (
          <ul className="dl-lines" aria-live="polite">
            {LINES.map((l, i) => <li key={l} className={i < line ? 'done' : i === line ? 'now' : ''}>{l}</li>)}
          </ul>
        )}
        <p className="dl-note">Private to you, nothing to sign up for. It clears itself after 24 hours.</p>
      </div>
    </main>
  );
}
