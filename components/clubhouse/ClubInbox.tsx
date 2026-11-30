'use client';
// Club news panel: three messages show on desktop and the rest scroll inside the panel; the full inbox opens in a popup.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

export type Staff = 'lm' | 'td' | 'sc' | 'lo';
export interface InboxMsg { from: Staff; text: string; href?: string; ago?: string; unread?: boolean; urgent?: boolean }
const STAFF: Record<Staff, { ini: string; name: string }> = {
  lm: { ini: 'LM', name: 'List Manager' }, td: { ini: 'TD', name: 'Trade desk' }, sc: { ini: 'SC', name: 'Head Scout' }, lo: { ini: 'LO', name: 'League office' },
};

function Row({ m, onGo }: { m: InboxMsg; onGo?: () => void }) {
  const s = STAFF[m.from];
  const body = (<>
    <span className={`cn-av ${m.from}`} aria-hidden="true">{s.ini}</span>
    <span className="cn-t"><b>{s.name}</b>{m.text}</span>
    <time>{m.ago ?? 'now'}</time>
  </>);
  const cls = `cn-msg ${m.unread ? 'un' : ''} ${m.urgent ? 'urgent' : ''}`;
  return m.href ? <Link href={m.href} className={cls} onClick={onGo}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function ClubInbox({ msgs }: { msgs: InboxMsg[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  const unread = msgs.filter((m) => m.unread).length;
  return (
    <section className="card cn" aria-labelledby="cn-h">
      <div className="cn-head">
        <h2 id="cn-h" className="eyebrow">Club news{unread ? ` · ${unread} new` : ''}</h2>
        {msgs.length > 3 && <button type="button" className="cn-more" onClick={() => setOpen(true)}>Open inbox ({msgs.length}) →</button>}
      </div>
      <div className="cn-scroll">{msgs.map((m, i) => <Row key={i} m={m} />)}</div>
      {open && createPortal(
        <div className="cn-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="cn-sheet" role="dialog" aria-modal="true" aria-label="Club inbox">
            <div className="cn-sheet-h"><h3>Club inbox</h3><button type="button" className="cs-x" onClick={() => setOpen(false)} aria-label="Close">✕</button></div>
            <div className="cn-list">{msgs.map((m, i) => <Row key={i} m={m} onGo={() => setOpen(false)} />)}</div>
          </div>
        </div>, document.body)}
    </section>
  );
}
