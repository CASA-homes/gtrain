'use client';
// Player news on the League page: one row across the page, one story tall. Swipe or scroll for more; Read more opens a story.
import Link from 'next/link';
import { useState } from 'react';
import { Portrait } from '@/components/Portrait';

export interface NewsItem { player: string; title: string; body: string; tag: string }
export function PlayerNews({ items, players }: { items: NewsItem[]; players: { id: number; name: string; afl_club: string | null }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="lb-news" tabIndex={0} role="group" aria-label="Player news, scrolls sideways">
      {items.map((n) => {
        const p = players.find((x) => x.name === n.player), on = open === n.player;
        return (
          <article key={n.player}>
            <Portrait club={p?.afl_club} size={34} label={n.player} />
            <b>{p ? <Link href={`/players/${p.id}`}>{n.title}</Link> : n.title}</b>
            <p className={on ? 'all' : undefined}>{n.body}</p>
            {n.body.length > 130 && <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : n.player)}>{on ? 'Show less' : 'Read more'}</button>}
          </article>
        );
      })}
    </div>
  );
}
