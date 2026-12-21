// Trademarket sections: the market (stock market, release clauses and free agents as tabs) and the trade desk (make a
// trade, list a player, and the planner).
import Link from 'next/link';

const NAV = [['market', '/market', 'The market'], ['desk', '/market/desk', 'Trade desk']] as const;
export type MarketSection = 'market' | 'desk' | 'free-agents' | 'planner';

/** The Trademarket's sections now live in the Trademarket menu in the header (components/Nav.tsx). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function MarketNav({ active }: { active: MarketSection }) {
  return null;
}
