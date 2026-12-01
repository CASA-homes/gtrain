// Demo league page tours: the first time a visitor lands on each main page, the guide walks them through it.
// `spot` is a CSS selector to highlight and scroll to, when the page has one.
import type { DemoGuideData } from '@/lib/demo';

export interface TourStep { title: string; body: string; spot?: string }
export type TourKey = 'clubhouse' | 'market' | 'league' | 'players' | 'rankings' | 'draft' | 'matchday' | 'settings' | 'contracts';

const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;

/** Which tour belongs to this path (the clubhouse tour only on your own club). */
export function tourFor(path: string, teamId: number): TourKey | null {
  if (path === `/clubhouse/${teamId}` || path === '/clubhouse') return 'clubhouse';
  if (path.startsWith('/contracts/clause')) return null;
  if (path.startsWith('/market')) return 'market';
  if (path.startsWith('/league/settings')) return 'settings';
  if (path.startsWith('/league')) return 'league';
  if (path.startsWith('/players')) return 'players';
  if (path.startsWith('/rankings')) return 'rankings';
  if (path.startsWith('/draft')) return 'draft';
  if (path.startsWith('/live')) return 'matchday';
  if (path.startsWith('/contracts')) return 'contracts';
  return null;
}

export function tourSteps(key: TourKey, g: DemoGuideData): TourStep[] {
  const share = g.share;
  const up = share && share.now > 0 ? Math.round(((share.now - share.cost) / share.cost) * 100) : null;
  switch (key) {
    case 'clubhouse': return [
      { title: 'Welcome to Your Club', body: `You coach one of ten clubs, two seasons into a keeper league. Up here: your KT bank (${kt(g.bank)}), your salary against the cap, how many players are contracted, and your squad size.`, spot: '.cb-wrap' },
      { title: 'Club news', body: 'Your inbox. The list manager, head scout and league office flag what needs you: a free agent to re-sign, a clause paid on one of your players, cap trouble, deals running out.', spot: '.ch-top2' },
      { title: 'Your squad', body: 'Your best 22, line by line. Drag a player (or tap ⇅) to move him, and save once. The Contracted column ticks anyone signed beyond this season. Tap a name for his full profile.', spot: '.sq-headrow' },
      { title: 'Contracts', body: 'Every deal: salary, years left and release clause. You have 13 players on deals (three in their final year, in yellow) plus three fresh draftees. Everyone else is an unsigned free agent: re-sign the ones you want before rivals bid. Extend, sign, change a clause or release from here.', spot: '.cb-tabs' },
      { title: 'Finances', body: share ? `Your bank, the salary cap and your share portfolio. You already own ${share.qty} shares in ${share.name}${up != null && up > 0 ? `, up ${up}% since July` : ''}. Players are traded like stocks here.` : 'Your bank, the salary cap and your share portfolio. Players are traded like stocks here.', spot: '.cb-tabs' },
    ];
    case 'market': return [
      { title: 'The Trademarket', body: 'Every player priced like a stock: his value comes from where his recent average ranks, so it rewards sustained form, not one hot week. Green rows are buyable right now.' },
      { title: 'Release clauses', body: 'Pay a player’s clause and he’s yours, unless his club pays a retention fee (half the clause) to keep him within 48 hours. Paid clauses show here with a countdown. Two buys per club per window.' },
      { title: 'Shares', body: 'Buy up to 3 shares in any player (10 exist per player). When his value climbs, so does your portfolio. Sell any time, less a small fee and tax on profit.' },
      { title: 'Trade desk, free agents, planner', body: 'Top right. The trade desk builds deals with players, picks and KT across any number of clubs. Free agents takes bids on unsigned players. The planner maps out next year’s cap.' },
    ];
    case 'league': return [
      { title: 'The league', body: 'Ladder, honour roll and two seasons of history: 2025 and 2026 premiers, spoons and best-and-fairest.' },
      { title: 'League chat and news', body: 'Banter, announcements and draft night news. The commish pins what matters.' },
    ];
    case 'players': return [
      { title: 'Every AFL player', body: 'Search and sort the whole competition. Filter by line, club, age or who’s available.' },
      { title: 'Player profiles', body: 'Open anyone for form, heat maps, scoring range, price history, splits against his position, and his contract with your league.' },
    ];
    case 'rankings': return [
      { title: 'Rankings', body: 'Power rankings and list ratings across the league: who’s built to win now, who’s built for later, and where every line ranks.' },
    ];
    case 'draft': return [
      { title: 'Draft centre', body: 'The 2027 national draft, pick by pick, with grades. Draft history and mock drafts live here too.' },
      { title: 'Draft night', body: 'On the night, the live draft room runs here: a pick clock, auto-pick from your queue, pick trades and a live feed. Draftees sign on the rookie scale automatically.' },
    ];
    case 'matchday': return [
      { title: 'Matchday', body: 'Pick your side each round here: tap Auto-pick for your best team, then tweak it, choose a captain and save. On game day it turns into live scores, head-to-head matchups and a live ladder.' },
      { title: 'Cup and mini comps', body: 'The Knockout Cup runs alongside the season for KT prizes, plus weekly mini comps and side bets between clubs.' },
    ];
    case 'settings': return [
      { title: 'You’re the commish', body: 'Milestone dates, scoring, team structure, the salary cap and release-clause rules. Change anything: it’s your sandbox.' },
      { title: 'Transfer windows', body: 'Set the preseason window and the optional mid-season window. While a window is open, clause buys move players straight away; outside it they move at season’s end.' },
    ];
    case 'contracts': return [
      { title: 'Contracts', body: 'Every contract in the league: who’s signed until when, what they cost and what their clause is. Sort it to find bargains.' },
    ];
  }
}
