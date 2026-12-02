// Trademarket sections: the market (stock market, release clauses and free agents as tabs) and the trade desk (make a
// trade, list a player, and the planner).
import Link from 'next/link';

const NAV = [['market', '/market', 'The market'], ['desk', '/market/desk', 'Trade desk']] as const;
export type MarketSection = 'market' | 'desk' | 'free-agents' | 'planner';

export function MarketNav({ active }: { active: MarketSection }) {
  const on = active === 'free-agents' ? 'market' : active === 'planner' ? 'desk' : active;
  return (
    <nav className="th-acts th-nav" aria-label="Trademarket">
      {NAV.map(([k, href, label]) => <Link key={k} href={href} className={`th-btn${k === on ? ' dk' : ''}`} aria-current={k === on ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}
