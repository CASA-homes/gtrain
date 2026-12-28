'use client';
// Player news on the League page: the newest six, with the rest a tap away.
import Link from 'next/link';
import { useState } from 'react';
import { Portrait } from '@/components/Portrait';

export interface NewsItem { player: string; title: string; body: string; tag: string }
export function PlayerNews({ items, players }: { items: NewsItem[]; players: { id: number; name: string; afl_club: string | null }[] }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <div className="lb-news">
        {(all ? items : items.slice(0, 6)).map((n) => {
          const p = players.find((x) => x.name === n.player);
          return (
            <article key={n.player}>
              <Portrait club={p?.afl_club} size={34} label={n.player} />
              <b>{p ? <Link href={`/players/${p.id}`}>{n.title}</Link> : n.title}</b>
              <p>{n.body}</p>
            </article>
          );
        })}
      </div>
      {items.length > 6 && <button type="button" className="lb-more" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit' }} onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${items.length}`}</button>}
    </>
  );
}
