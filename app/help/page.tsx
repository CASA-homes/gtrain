import type { Metadata } from 'next';
import Link from 'next/link';

// Help: FAQs for commissioners and coaches, and a glossary of Keeper HQ terms. Public (no sign-in), so new commishes can
// read it before they start. Every glossary term has an id, so other pages can link straight to it (/help#kt).
export const metadata: Metadata = {
  title: 'Help, FAQs and glossary · Keeper HQ',
  description: 'How Keeper HQ works: setting up a league, inviting coaches, contracts, caps, deadlines, and what every term means.',
};

const CONTACT = 'hello@keeperhq.au';

const FAQ: { group: string; items: [string, React.ReactNode][] }[] = [
  {
    group: 'Setting up a league',
    items: [
      ['How do I start a league?', <>Tap <b>Start your league</b> on the home page, make an account with your email, then name your league and your club, pick how many clubs and your draft day, and choose standard rules or your own. It takes about two minutes. You become the league&rsquo;s commish.</>],
      ['How do I add my league mates?', <>At the end of setup you get a <b>league code</b> and an invite link. Send the link to your coaches. Each one signs up, picks a club, and you approve them. Every coach in the league can share the link from <b>League › Invite a coach</b>, but only the commish can approve people, and anyone waiting for approval shows as a dot on the settings menu (the gear, top right).</>],
      ['Can I change how many clubs are in the league?', <>Yes, until the draft starts. Go to <b>League settings › Clubs</b> to add a club or remove an empty one (no coach and no players yet). Leagues can have 4 to 16 clubs, and draft picks are renumbered for you. Once the draft starts, the clubs are locked in.</>],
      ['Can I change the rules after setup?', <>Yes. Caps, list sizes, keepers, scoring, draft prices, fines and the league economy are all in <b>League settings</b>. Scoring can only be changed in the pre-season.</>],
      ['How do squads get filled?', <>Three ways, chosen at setup: coaches tick their current squad off the AFL list and you sign each one off; everyone drafts from scratch in the draft room; or you upload a spreadsheet with every club&rsquo;s list.</>],
      ['What does it cost?', <>Keeper HQ is free for 2027. <b>Standard</b> is free forever and covers the whole keeper game: the draft, contracts and the cap, KT and the league bank, trades and matchday. <b>Premium</b> adds the Knockout Cup, mini games, the stock market, league bets, games for the club and holographic cards; from 2028 it&rsquo;s $10 per coach per season, paid once by the commish. <b>Crystal Ball</b> is a personal add-on for draft projections, free to turn on in 2027. See <a href="/membership">Membership</a>.</>],
    ],
  },
  {
    group: 'Dates and deadlines',
    items: [
      ['Where do I see and change the league’s dates?', <>All the key dates are in <b>League settings › Season and scoring</b>: the pre-season window, draft day, the mid-season window and Free Agent Day. Draft day can also be moved in the <b>Draft centre</b>.</>],
      ['What happens at the contract deadline?', <>The <a href="#contract-deadline">contract deadline</a> is when the draft starts. By then every club must be under its <a href="#keeper-cap">keeper cap</a> with no more than its keeper limit signed. Players nobody signed go into the draft pool.</>],
      ['What is the mid-season window?', <>A spell during the season when <a href="#release-clause">release clauses</a> and <a href="#free-agent">free agent</a> signings move players straight away. Players in their <a href="#final-year">final year</a> who aren&rsquo;t re-signed by the time it closes become pending free agents.</>],
      ['When do lineups lock?', <>Rolling lockout: each player locks when his AFL game starts. Until then you can move him, captain him or bench him.</>],
    ],
  },
  {
    group: 'Contracts and the cap',
    items: [
      ['How do contracts work?', <>Every keeper is on a contract of one to five years. The salary is based on his <a href="#market-value">market value</a>: the longer the deal, the less you pay each season. You also choose a <a href="#release-clause">release clause</a>, which decides how easily a rival can buy him.</>],
      ['Can a rival take my player?', <>Only in certain ways, and it depends on his status. A contracted player can be bought by paying his release clause, and you get 48 hours to keep him. Rookies can&rsquo;t be bought. Pending free agents take offers, but you can match the best one. Open free agents are anyone&rsquo;s.</>],
      ['What happens if I’m over the cap?', <>At the contract deadline you can go over the keeper cap up to the league&rsquo;s allowed <a href="#deficit">deficit</a>, but the overage comes off next season&rsquo;s cap and costs KT. Beyond that you&rsquo;ll need to trade or release someone.</>],
      ['Is KT real money?', <>No. <a href="#kt">KT</a> are league tokens with no cash value. You use them for clause buys, fees, trades and side games.</>],
    ],
  },
];

const TERMS: [string, string, React.ReactNode][] = [
  ['commish', 'Commish', 'The league commissioner. Sets the rules and dates, approves coaches, signs off squads and approves trades.'],
  ['kt', 'KT (tokens)', 'Your club’s bank. Spent on release clauses, fees, trades, shares and side games, and earned from sales, prizes and the league payout. No cash value.'],
  ['keeper', 'Keeper', 'A player you keep from one season to the next instead of putting him back in the draft.'],
  ['rookie-keeper', 'Rookie keeper', 'The extra keeper spot reserved for a young player with few AFL games (10 or fewer in the standard rules).'],
  ['keeper-cap', 'Keeper cap (hard cap)', 'The most your kept players’ salaries can add up to at the contract deadline.'],
  ['soft-cap', 'Soft cap (season cap)', 'The most your whole list can cost during the season, once draftees and signings are added.'],
  ['deficit', 'Deficit', 'How far over the keeper cap a club may go at the deadline. The overage comes off next season’s cap and costs KT.'],
  ['market-value', 'Market value', 'A player’s price, worked out from his last 30 games with recent games counting more. Contracts, clauses and shares are all priced from it.'],
  ['potential', 'Potential (stars)', 'Where a player is heading, graded against his own line (defenders against defenders, forwards against forwards). Built from his 2026 scoring, his trend, his age and, for young players, where he was picked. 5 stars needs an elite season already on the board.'],
  ['holo', 'Holographic card', 'Premium. Each AFL club’s top fantasy scorer in a round gets a shiny holographic card for the next round, then goes back to normal unless he tops his club again.'],
  ['contract', 'Contract', 'One to five years at a set salary. Longer deals cost less each season.'],
  ['home-grown', 'Home-grown discount', 'A discount on extensions for players your club drafted or developed (20% in the standard rules).'],
  ['release-clause', 'Release clause', 'The KT a rival must pay to buy your contracted player. Standard is the default; High is harder to trigger but costs 20% more salary; no clause means he can’t be bought but costs 40% more salary.'],
  ['retention', 'Retention fee', 'When a rival pays your player’s clause, the KT you pay to keep him instead. You have 48 hours.'],
  ['extension', 'Extension', 'Re-signing a player before his contract runs out.'],
  ['rookie-contract', 'Rookie contract', 'A one-season deal for a player new to an AFL list. Half price, no release clause, and never a free agent mid-season.'],
  ['redraft-contract', 'Redraft contract', 'A one-season draft day deal for everyone else you draft. Sign him to a real contract before the mid-season window or he becomes a free agent.'],
  ['final-year', 'Final year', 'The last season of a player’s contract. Extend him before the mid-season window closes or he becomes a pending free agent.'],
  ['free-agent', 'Pending free agent', 'A player out of contract soon. Rivals can offer at least his market value; his own club picks an offer or matches the best one. He moves at season’s end.'],
  ['open-free-agent', 'Open free agent', 'A player with no club. Make him an offer and he’s yours; he moves straight away while a window is open.'],
  ['contract-deadline', 'Contract deadline', 'When the draft starts. Keepers must be signed and under the keeper cap by then; unsigned players go into the draft pool.'],
  ['free-agent-day', 'Free Agent Day', 'The day the mid-season window opens: unsigned redraft players become free agents.'],
  ['window', 'Transfer window', 'A period when clause buys and free agent signings move players straight away. Outside a window they move at the next deadline.'],
  ['dead-salary', 'Dead salary', 'Salary you still carry after releasing a player on a contract.'],
  ['msd', 'Mid-season draft', 'A short draft during the season: each club drops players and picks replacements.'],
  ['league-bank', 'League bank', 'Where fees, levies and tournament cuts collect. The commish pays it back out at season’s end.'],
  ['shares', 'Shares (stock market)', 'Optional. Buy shares in players with KT and sell them later at market value, less fees. The commish can switch it off.'],
  ['knockout-cup', 'Knockout Cup', 'An optional knockout comp that runs alongside the season, with its own prizes.'],
];

const wrap: React.CSSProperties = { maxWidth: 780, margin: '0 auto', padding: '40px 20px 80px', lineHeight: 1.6, color: '#1f2a24' };
const h1: React.CSSProperties = { fontSize: 34, fontWeight: 800, letterSpacing: '-0.01em', margin: '0 0 6px' };
const h2: React.CSSProperties = { fontSize: 22, fontWeight: 800, margin: '36px 0 6px', color: '#2f5a43' };
const h3: React.CSSProperties = { fontSize: 13, fontWeight: 700, margin: '22px 0 4px', color: '#80622a', textTransform: 'uppercase', letterSpacing: '.06em' };
const muted: React.CSSProperties = { color: '#6b7a71', fontSize: 15 };
const q: React.CSSProperties = { borderBottom: '1px solid #e4e8e2', padding: '10px 0' };

export default function HelpPage() {
  return (
    <main style={wrap}>
      <p style={{ ...muted, marginBottom: 20 }}><Link href="/">← Keeper HQ</Link></p>
      <h1 style={h1}>Help</h1>
      <p style={muted}>How Keeper HQ works, and what every term means. <a href="#glossary">Jump to the glossary</a>.</p>

      <h2 style={h2}>FAQs</h2>
      {FAQ.map((g) => (
        <section key={g.group}>
          <h3 style={h3}>{g.group}</h3>
          {g.items.map(([question, a]) => (
            <details key={question} style={q}>
              <summary style={{ fontWeight: 650, cursor: 'pointer' }}>{question}</summary>
              <p style={{ margin: '8px 0 4px' }}>{a}</p>
            </details>
          ))}
        </section>
      ))}

      <h2 id="glossary" style={h2}>Glossary</h2>
      <dl style={{ margin: 0 }}>
        {TERMS.map(([id, term, def]) => (
          <div key={id} id={id} style={{ ...q, scrollMarginTop: 16 }}>
            <dt style={{ fontWeight: 700 }}>{term}</dt>
            <dd style={{ margin: '2px 0 0', color: '#33413a' }}>{def}</dd>
          </div>
        ))}
      </dl>

      <p style={{ ...muted, marginTop: 32 }}>Still stuck? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </main>
  );
}
