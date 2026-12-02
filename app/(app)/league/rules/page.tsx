// League › Rules & guide: every rule a coach needs in one place, with this league's own numbers and dates. Contracts,
// the salary cap, draft day contracts (rookie and redraft), how players move (trades, release clauses, the mid-season
// window, free agency), reminders, and worked examples. Linked from the League page and from the info icons in Contracts.
import Link from 'next/link';
import { SubHead } from '@/components/LeagueSubpage';
import { scheduleKeys, fmt, type Milestones } from '@/components/SeasonSchedule';
import { getContracts } from '@/lib/contracts';
import { keeperLabel, keeperSpots } from '@/lib/keepers';
import { getLeagueRules } from '@/lib/league-rules-server';
import { getLeagueName } from '@/lib/league-name';
import { createClient } from '@/lib/supabase/server';
import '@/components/league/rules.css';

export const metadata = { title: 'Rules & guide' };
export const dynamic = 'force-dynamic';

const k$ = (n: number) => `$${Math.round(n).toLocaleString('en-AU')}k`;
const kt = (n: number) => `${Math.round(n).toLocaleString('en-AU')} KT`;
const longDay = (s: string) => new Date(`${s}T12:00:00+08:00`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

const SECTIONS: [string, string][] = [
  ['dates', 'Key dates'], ['squads', 'Lists & keepers'], ['cap', 'Salary cap'], ['contracts', 'Contracts & clauses'],
  ['draft-contracts', 'Draft day contracts'], ['movement', 'How players move'], ['window', 'Mid-season window'], ['reminders', 'Reminders'], ['examples', 'Examples'],
];

export default async function RulesPage() {
  const [d, rules, leagueName] = await Promise.all([getContracts().catch(() => null), getLeagueRules(), getLeagueName()]);
  const s = d?.settings ?? null;
  const p = { r1: s?.draft_r1_k ?? 30, r2: s?.draft_r2_k ?? 20, r3: s?.draft_r3_k ?? 10, rookiePct: s?.rookie_pct ?? 50, homeGrown: s?.home_grown_pct ?? 20 };
  const rk = (n: number) => Math.max(5, Math.ceil((n * p.rookiePct) / 100));
  const season = s?.season ?? 2027;
  const sb = await createClient();
  const { data: dr } = await sb.from('draft_room').select('starts_at').eq('year', season).maybeSingle();
  const m: Milestones = { ...rules.dates, draft_at: (dr as { starts_at: string | null } | null)?.starts_at ?? null, release: s?.rookie_lock_at ?? null, deadline: s?.setup_until ?? null, prices: { ...p, cap: s?.season_cap_k } };
  const keys = scheduleKeys(m);
  const midOpen = rules.dates.mid_open, midClose = rules.dates.mid_close;
  const deadline = s?.setup_until ? new Date(s.setup_until).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Australia/Perth' }) : null;
  const lineup = s?.lineup ?? { DEF: 5, MID: 7, RUC: 1, FWD: 5 };
  const cap = s?.season_cap_k ?? 1150, keeperCap = s?.keeper_cap_k ?? 925, taxLine = s?.tax_line_k ?? 1050;
  const maxYears = s?.max_years ?? 5;
  const lf = [1.1, 1.05, 1, 0.925, 0.85];

  return (
    <div className="wrap rl">
      <SubHead eyebrow="Rules & guide" title="Rules & guide" sub={`How ${leagueName || 'the league'} works: contracts, the cap, draft day, and how players move. Numbers and dates are this league’s own.`} />

      <nav className="rl-toc" aria-label="On this page">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>

      <section id="dates" className="rl-card">
        <h2>Key dates <span className="rl-eb">{season}</span></h2>
        <p className="rl-lead">All times are Perth time. A window that “closes” on a date stays open to the end of that day.</p>
        <div className="rl-dates">
          {keys.map((k) => (
            <div key={k.key} className="rl-date">
              <i style={{ background: k.tone }} />
              <div>
                <b>{k.label}</b> <span className="rl-when">{k.end ? `${fmt(k.date)} – ${fmt(k.end)}` : fmt(k.date)}</span>
                {k.note && <p className="rl-note">{k.note}</p>}
                {k.detail && <ul>{k.detail.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="squads" className="rl-card">
        <h2>Lists & keepers</h2>
        <dl className="rl-dl">
          <dt>List size</dt><dd>{s?.list_size ?? 33} players.</dd>
          <dt>Keepers</dt><dd>{keeperLabel(s)}: {keeperSpots(s) - 1} keepers plus one rookie slot, all on contracts.</dd>
          <dt>Team each round</dt><dd>{lineup.DEF} defenders, {lineup.MID} midfielders, {lineup.RUC} ruck, {lineup.FWD} forwards, plus emergencies.</dd>
          <dt>Rookie slot</dt><dd>One player with 10 or fewer games whose salary doesn’t count to your cap this season. Set it by the contract deadline{deadline ? ` (${deadline})` : ''}; it locks with the deadline.</dd>
        </dl>
      </section>

      <section id="cap" className="rl-card">
        <h2>Salary cap</h2>
        <dl className="rl-dl">
          <dt>Keeper cap</dt><dd>{k$(keeperCap)}. Your keepers have to fit under this before the draft.</dd>
          <dt>Season cap</dt><dd>{k$(cap)}. Your whole list, keepers plus draft day contracts and any signings, has to fit under this all season. Every signing, offer and match is checked against it.</dd>
          <dt>Tax line</dt><dd>{k$(taxLine)}. Go over it and you pay luxury tax, shared among the bottom three clubs.</dd>
        </dl>
      </section>

      <section id="contracts" className="rl-card">
        <h2>Contracts & clauses</h2>
        <dl className="rl-dl">
          <dt>Length</dt><dd>1 to {maxYears} seasons. Shorter deals cost more a year: {lf.slice(0, maxYears).map((f, i) => `${i + 1} yr ${f > 1 ? '+' : f < 1 ? '−' : '±'}${Math.abs(Math.round((f - 1) * 1000) / 10)}%`).join(' · ')}.</dd>
          <dt>Price</dt><dd>Every player has a market value (shown everywhere as Market). A contract is his market value for that length, plus a clause premium.</dd>
          <dt>Release clause</dt><dd>Standard ({s?.clause_std_pct ?? 25}% of value in KT), high ({s?.clause_high_pct ?? 50}%, +{s?.high_pct ?? 20}% salary) or no clause (+{s?.none_pct ?? 40}% salary, he can’t be bought). Any club can pay a clause; his club gets 48 hours to keep him on the buyer’s terms{(s?.retain_pct ?? 50) > 0 ? ` by paying ${s?.retain_pct ?? 50}% of the clause to the league bank` : ''}. {s?.max_buys ?? 2} clause buys per club per window.</dd>
          <dt>Home-grown</dt><dd>{p.homeGrown}% off market value when you re-sign your own player: keepers at setup, your draft day players when you sign them to a full contract, and your rookies when you re-sign them.</dd>
          <dt>Extensions</dt><dd>Add years to a current deal at market value (home-grown discount if he’s yours) plus a {s?.ext_premium_pct ?? 10}% premium and a {kt(s?.ext_fee_kt ?? 50)} fee. Then he’s locked for 12 months.</dd>
          <dt>Delisting</dt><dd>Release a player and part of his salary stays on your cap as dead money, plus a {s?.release_fee_pct ?? 10}% release fee.</dd>
        </dl>
      </section>

      <section id="draft-contracts" className="rl-card rl-key">
        <h2>Draft day contracts</h2>
        <p className="rl-lead">Every player you take on draft day signs one of two contracts, priced by the round you took him in. The salary is locked for the season.</p>
        <table className="rl-table">
          <thead><tr><th>Round</th><th>Redraft contract</th><th>Rookie contract</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>{k$(p.r1)}</td><td>{k$(rk(p.r1))}</td></tr>
            <tr><td>2</td><td>{k$(p.r2)}</td><td>{k$(rk(p.r2))}</td></tr>
            <tr><td>3 and later</td><td>{k$(p.r3)}</td><td>{k$(rk(p.r3))}</td></tr>
          </tbody>
        </table>
        <div className="rl-two">
          <div>
            <h3>Rookie contract</h3>
            <p><b>Who:</b> players new to an AFL list this year. For the {season} draft that’s the {season - 1} national draft class plus anyone added through the SSP or similar who has never been on an AFL list. Players picked up again after an earlier AFL career (a supplemental re-listing, say) are <i>not</i> rookies.</p>
            <ul>
              <li>Half the round price, running to next year’s contract deadline.</li>
              <li>No release clause all season: nobody can buy him.</li>
              <li>Never a free agent mid-season. Nothing to do until the off-season.</li>
              <li>Keep him by extending: his market value less {p.homeGrown}% home-grown, plus the {s?.ext_premium_pct ?? 10}% extension premium and {kt(s?.ext_fee_kt ?? 50)} fee, like any extension.</li>
            </ul>
          </div>
          <div>
            <h3>Redraft contract</h3>
            <p><b>Who:</b> everyone else you draft: established players going around again in the draft pool.</p>
            <ul>
              <li>The full round price, running to next year’s contract deadline.</li>
              <li>No release clause until the mid-season window.</li>
              <li><b>Sign him before the window opens ({longDay(midOpen)})</b> on a fresh contract to the end of the season: market value less {p.homeGrown}% home-grown (+10% for a one-season deal), your choice of clause. It replaces the redraft contract straight away and has no 12-month lock.</li>
              <li>To keep him for {season + 1} and beyond, extend him like any player (premium and fee).</li>
              <li>Not signed when the window opens? He becomes a free agent and rival clubs can poach him (see <a href="#window">Mid-season window</a>).</li>
            </ul>
          </div>
        </div>
        <p className="rl-note">The commish can switch a contract between rookie and redraft if the site gets a player wrong.</p>
      </section>

      <section id="movement" className="rl-card">
        <h2>How players move</h2>
        <dl className="rl-dl">
          <dt>Trades</dt><dd><b>Player and pick trades can happen any time of year</b>, windows open or closed, including the month between the contract deadline and the draft. Use the Trade Desk; both clubs agree and both have to stay under the cap.</dd>
          <dt>Windows</dt><dd>The pre-season window runs from {fmt(rules.dates.preseason_open)} to the contract deadline{deadline ? ` (${deadline})` : ''}. The mid-season window runs {fmt(midOpen)} to {fmt(midClose)}. While a window is open, release clauses and free agent signings move players straight away; otherwise they move at the contract deadline.</dd>
          <dt>Release clauses</dt><dd>Pay a player’s clause and his club has 48 hours to keep him. If they don’t, he’s yours: straight away while a window is open, otherwise on deadline day.</dd>
          <dt>Redraft free agents</dt><dd>Draft day players whose club didn’t sign them before the mid-season window. See below.</dd>
          <dt>Final-year players</dt><dd>Not re-signed by the time the mid-season window closes, they take offers for next season. His club can match the best one; otherwise he moves on deadline day.</dd>
          <dt>Off-season free agents</dt><dd>A player on your list without a contract for the new season is still poachable until the contract deadline{deadline ? ` (${deadline})` : ''}. Rivals offer; you accept one, match one, or (while no offers are on the table) sign him yourself with the home-grown discount for as long as you like to make him a keeper. Anyone who agrees to join another club moves on deadline day.</dd>
          <dt>Out of contract</dt><dd>Still unsigned on deadline day, a player goes into the draft pool.</dd>
        </dl>
      </section>

      <section id="window" className="rl-card rl-key">
        <h2>Mid-season window <span className="rl-eb">{fmt(midOpen)} – {fmt(midClose)}</span></h2>
        <ol className="rl-steps">
          <li><b>Before it opens.</b> Your list manager reminds you 7 days, 48 hours and 24 hours out, naming every redraft player you haven’t signed. Sign them from Contracts to keep them safe.</li>
          <li><b>It opens ({longDay(midOpen)}).</b> Every redraft player still on his redraft contract becomes a free agent. He stays on your list, on his draft day salary, until someone takes him.</li>
          <li><b>Rival offers.</b> Any club can offer him a contract: at least his market value (no home-grown discount for them), to the end of the season or longer, with KT and picks as sweeteners. They need room under the {k$(cap)} cap for this season.</li>
          <li><b>You choose.</b> Accept the offer you like best: he moves straight away and the KT comes to you. Or match any offer at its terms (no discount when matching) and keep him. With two or more offers, the choice is yours, not the highest score.</li>
          <li><b>48 hours.</b> Every new offer gives you 48 hours to answer. Do nothing and the best offer signs him.</li>
          <li><b>No offers yet?</b> You can still sign him yourself to the end of the season with the home-grown discount.</li>
          <li><b>It closes ({longDay(midClose)}, end of day).</b> Players stop moving mid-season.</li>
          <li><b>After the window.</b> Free agents nobody took stay with you. Clubs can still lodge offers (at least market value, to the end of the season or longer), but nobody moves until deadline day. You can sign him yourself while no offers are on the table, accept an offer, or match one, any time up to next year’s contract deadline. A contract you give him then runs to deadline day: extend him onto a new contract for next season or he becomes a free agent again on deadline day. On deadline day any offer still open is settled (the best one signs him) and players who agreed to join another club move.</li>
        </ol>
      </section>

      <section id="reminders" className="rl-card">
        <h2>Reminders</h2>
        <ul className="rl-list">
          <li>7 days, 48 hours and 24 hours before the mid-season window: which redraft players you still need to sign.</li>
          <li>When the window opens: which of your players are now free agents.</li>
          <li>Every offer on one of your free agents, with how long you have to answer.</li>
          <li>When your offer is accepted or matched.</li>
        </ul>
        <p className="rl-note">Turn on notifications from your account menu to get these on your phone.</p>
      </section>

      <section id="examples" className="rl-card">
        <h2>Examples</h2>
        <div className="rl-ex">
          <h3>A redraft star</h3>
          <p>You take an established midfielder with pick 6 (round 1). He’s on a redraft contract at {k$(p.r1)} until the window. In May you sign him to the end of the season with no clause, at his market value less {p.homeGrown}%. The window doesn’t touch him. Later you extend him for 4 more years (premium and fee) to lock him in as a keeper.</p>
        </div>
        <div className="rl-ex">
          <h3>The number 1 rookie</h3>
          <p>The first pick in the draft is a {season - 1} AFL draftee. He signs a rookie contract at {k$(rk(p.r1))} for the whole season: no clause, no free agency. To keep him you extend him like anyone else: market value less {p.homeGrown}%, plus the extension premium and fee.</p>
        </div>
        <div className="rl-ex">
          <h3>Fitting it under the cap</h3>
          <p>Keepers on {k$(890)}. Three round 2 redraft picks ({k$(p.r2 * 3)}), six rookies from round 3 ({k$(rk(p.r3) * 6)}) and six more redraft picks from round 3 ({k$(p.r3 * 6)}) take the list to {k$(890 + p.r2 * 3 + rk(p.r3) * 6 + p.r3 * 6)}. Signing the three round 2 players to full deals before the window adds the gap between their draft salary and their discounted market value; the draft room and your Contracts page show the room you have.</p>
        </div>
        <div className="rl-ex">
          <h3>Off-season news</h3>
          <p>Your defender had a quiet year and is on your list without a contract for next season, so he’ll be released on deadline day. Then the AFL trade period sends him to a club where he’ll play every week. Rivals can offer for him until deadline day, so you get in first: sign him for a full season or longer (home-grown discount) and he’s one of your keepers. If a rival offers first, you accept or match.</p>
        </div>
        <div className="rl-ex">
          <h3>Poached in the window</h3>
          <p>You didn’t sign a redraft forward. On day one of the window a rival offers his {k$(40)} market value for 2 years plus 100 KT. You have 48 hours: accept (he leaves now, you bank 100 KT and free his draft salary) or match at {k$(40)} for 2 years and keep him.</p>
        </div>
      </section>

      <p className="rl-foot"><Link href="/league">← Back to the League</Link> · Questions or a ruling: ask the commish.</p>
    </div>
  );
}
