'use client';
// Trademarket player market: three tabs over one card slot. Stock market (every player as a share, the default),
// players you can buy on a release clause, and players you can contract as free agents. ?tab= keeps the choice in the URL.
import { useEffect, useState, type ReactNode } from 'react';

const TABS = [['stock', 'Stock market'], ['clauses', 'Release clauses'], ['free-agents', 'Free agents']] as const;
type Tab = (typeof TABS)[number][0];

export function MarketTabs({ stock, clauses, fa, counts, initial = 'stock', shares = true }: { /** extra finances on: the board is a stock market, else a price list */ shares?: boolean; stock: ReactNode; clauses: ReactNode; fa: ReactNode; counts: { clauses: number; fa: number }; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  useEffect(() => {
    const u = new URL(window.location.href);
    if (tab === 'stock') u.searchParams.delete('tab'); else u.searchParams.set('tab', tab);
    window.history.replaceState(null, '', u.toString());
  }, [tab]);
  return (
    <div className="mt-wrap">
      <div className="mt-tabs" role="tablist" aria-label="Player market">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`mt-${k}`} aria-selected={tab === k} aria-controls={`mt-p-${k}`} className={tab === k ? 'on' : undefined} onClick={() => setTab(k)}>
            {k === 'stock' && !shares ? 'Player values' : label}{k === 'clauses' ? <em>{counts.clauses}</em> : k === 'free-agents' ? <em>{counts.fa}</em> : null}
          </button>
        ))}
      </div>
      {TABS.map(([k]) => (
        <div key={k} role="tabpanel" id={`mt-p-${k}`} aria-labelledby={`mt-${k}`} hidden={tab !== k}>
          {k === 'stock' ? stock : k === 'clauses' ? clauses : fa}
        </div>
      ))}
    </div>
  );
}
