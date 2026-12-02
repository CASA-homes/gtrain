// A club's contracts, shown in the Clubhouse under "Contracts". Cap and lock-in at the top, then anything waiting on
// the coach (a clause paid on one of their players, offers on their pending free agents), final-year decisions, the
// full filterable list, committed salary by season and players not yet on contract.
import Link from 'next/link';
import { DraftRequest, KcClock, LockAllButton, MatchRedraftButton, RunButton } from '@/components/contracts/client';
import { getLeagueRules } from '@/lib/league-rules-server';
import { ContractsTour, TourButton } from '@/components/contracts/ContractsTour';
import { RookiePicker } from '@/components/contracts/finance-client';
import { ContractsTable, type BuyInfo, type CtRow, type CtStatus } from '@/components/contracts/ContractsTable';
import { keeperLabel, keeperSpots } from '@/lib/keepers';
import { clauseKt, inSetup, moneyK, releaseCost, valueTrend, getContracts, isFinalYear, kt, money, playerAge, yearsLeft, type Contract } from '@/lib/contracts';
import './contracts.css';

export async function ClubContracts({ teamId }: { teamId: number }) {
  const [d, rules] = await Promise.all([getContracts(), getLeagueRules()]);
  const s = d.settings;
  const club = d.clubs.get(teamId);
  if (!s || !d.ready || !club) {
    return (
      <section className="kc-card brass">
        <h2>Contracts aren’t set up yet</h2>
        <p className="kc-sub">The commish sets every keeper on a contract to start the shadow season. {d.me?.is_commish ? <Link href="/contracts/admin">Set it up</Link> : null}</p>
      </section>
    );
  }
  const mine = !!d.me && !d.me.is_guest && d.me.team_id === teamId;
  // Only the club's own coach acts on its contracts. The commish fixes things from League › Overrides.
  const canManage = mine;
  const setup = inSetup(s);
  const windowOpen = !!s.window_open && !!s.window_closes_at && new Date(s.window_closes_at) > new Date();
  const team = (id: number | null) => d.teams.find((t) => t.id === id)?.name ?? '—';
  // Mid-season window (League settings dates, Perth): redraft contracts not signed by the time it opens become free agents.
  const perthDay = (iso: string) => new Date(`${iso}T00:00:00+08:00`);
  const midOpen = rules.dates.mid_open, midClose = rules.dates.mid_close;
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const midLive = (today >= midOpen && today <= midClose) || (s.window_kind === 'midseason' && windowOpen);
  const midPast = today > midClose;
  const dayFmt = (iso: string) => perthDay(iso).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' });
  const name = (pid: number) => d.players.get(pid)?.name ?? `Player ${pid}`;

  const contracts = d.active.filter((c) => c.team_id === teamId);
  const pendingClaim = new Map(d.claims.filter((c) => c.status === 'pending').map((c) => [c.contract_id, c]));
  const leaving = new Map(d.pending.filter((p) => p.team_id !== teamId).map((p) => [p.player_id, p]));
  const ownNext = new Map(d.pending.filter((p) => p.team_id === teamId).map((p) => [p.player_id, p]));
  const faOf = new Map(d.freeAgents.filter((f) => f.kind === 'pending' || f.kind === 'redraft').map((f) => [f.player_id, f]));
  const openAuction = new Set(d.auctions.filter((a) => a.seller_team === teamId).map((a) => a.contract_id));

  const statusOf = (c: Contract): [CtStatus, string] => {
    const cl = pendingClaim.get(c.id);
    if (cl) return ['claim', `Clause paid by ${team(cl.buyer_team)} · keep him by ${new Date(cl.expires_at).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Perth' })} or he leaves`];
    const lv = leaving.get(c.player_id);
    if (lv) return ['moving', `Departing end of ${s.season} → ${team(lv.team_id)}`];
    const fa = faOf.get(c.player_id);
    if (fa && fa.kind === 'redraft') return ['pending', `Free agent (redraft) · ${fa.offers} offer${fa.offers === 1 ? '' : 's'}${fa.match_by ? ' · answer within 48 hours of an offer' : midLive ? '' : ' · moves on deadline day if you accept an offer'}`];
    if (fa) return ['pending', `Free agent · ${fa.offers} offer${fa.offers === 1 ? '' : 's'}${fa.closes_at ? ` · week ends ${new Date(fa.closes_at).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' })}` : ''}`];
    const ext = ownNext.get(c.player_id);
    if (isFinalYear(s, c) && ext) return ['extended', `Extended to ${ext.end_season}`];
    if (c.redraft) return ['redraft', midLive || midPast ? 'Redraft contract · free agent now' : `Redraft contract · sign before ${dayFmt(midOpen)} or he’s a free agent`];
    if (c.how === 'draft' && c.rookie && c.start_season === s.season) return ['rookie', `Rookie contract · no clause, safe all ${s.season}`];
    if (isFinalYear(s, c) && c.how === 'draft') return ['draft', 'Draft deal · 1 season'];
    if (isFinalYear(s, c)) return ['final', 'Final year'];
    if (c.rookie) return ['rookie', `Rookie deal · ${yearsLeft(s, c)} yrs`];
    return ['contract', `${yearsLeft(s, c)} yrs left`];
  };

  const rows: CtRow[] = contracts.map((c) => {
    const p = d.players.get(c.player_id); const rate = d.rates.get(c.player_id) ?? 0; const ext = ownNext.get(c.player_id);
    const [status, statusLabel] = statusOf(c);
    return {
      id: c.id, playerId: c.player_id, name: p?.full_name ?? p?.name ?? `Player ${c.player_id}`, positions: p?.positions ?? [], club: p?.afl_club ?? null,
      age: playerAge(p), avg: p?.average ?? null, games: p?.games ?? 0, salary: c.salary_k, base: c.base_k, rate,
      start: c.start_season, end: c.end_season, yearsLeft: yearsLeft(s, c), provisional: !!c.provisional, tier: c.tier, clause: clauseKt(s, c, rate, d.pendingFa.has(c.player_id)),
      status, statusLabel, homeGrown: c.home_grown, extEnd: ext?.end_season ?? null, extSalary: ext?.salary_k ?? null,
      onAuction: openAuction.has(c.id), lockedUntil: c.locked_until, ...(() => { const rc = releaseCost(s, c); return { dead: rc.now, deadLater: rc.later, deadYears: rc.laterYears, releaseFee: rc.fee }; })(),
      trend: valueTrend(p),
      tone: status === 'claim' ? 'red' : status === 'moving' ? 'moving' : status === 'pending' ? 'fa' : status === 'final' || status === 'draft' || status === 'redraft' ? 'amber' : null,
      redraftId: c.redraft && !faOf.get(c.player_id)?.offers ? c.id : null,
      movingTo: status === 'moving' ? team(leaving.get(c.player_id)?.team_id ?? null) : null,
    };
  });

  const draftRequests = contracts.filter((c) => c.status === 'active' && c.draft_review);
  const incomingClaims = d.claims.filter((c) => c.status === 'pending' && c.seller_team === teamId);
  const outgoingClaims = d.claims.filter((c) => c.status === 'pending' && c.buyer_team === teamId);
  const myPendingFas = d.freeAgents.filter((f) => f.kind === 'pending' && f.ex_team === teamId);
  const myRedraftFas = d.freeAgents.filter((f) => (f.kind === 'redraft' || (f.kind === 'offseason' && f.offers > 0)) && f.ex_team === teamId);
  const redraftLeft = contracts.filter((c) => c.redraft && !faOf.has(c.player_id));
  const draftRookies = contracts.filter((c) => c.how === 'draft' && c.rookie && c.start_season === s.season);
  const arriving = d.pending.filter((p) => p.team_id === teamId && !contracts.some((c) => c.player_id === p.player_id));
  const departing = [...leaving.values()].filter((p) => contracts.some((c) => c.player_id === p.player_id));

  const years = Array.from({ length: 5 }, (_, i) => s.season + i);
  // Rookie slot: this season only, locked from player drop day.
  const rookie = contracts.find((c) => c.rookie_slot_season === s.season) ?? null;
  // The rookie slot locks with the contract deadline.
  const rookieLockAt = s.setup_until ?? s.rookie_lock_at;
  const rookieLocked = !!rookieLockAt && new Date(rookieLockAt) <= new Date() && !d.me?.is_commish;
  const dropDay = rookieLockAt ? new Date(rookieLockAt).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' }) : null;
  const rookieOptions = contracts.filter((c) => (d.players.get(c.player_id)?.career_games ?? 99) <= 10 && c.start_season <= s.season && c.end_season >= s.season)
    .sort((a, b) => b.salary_k - a.salary_k)
    .map((c) => { const p = d.players.get(c.player_id); return { id: c.player_id, label: `${p?.name ?? `Player ${c.player_id}`} · ${p?.career_games ?? 0} games · ${money(c.salary_k)} off cap` }; });
  // Another coach looking at this club can bid on release clauses.
  const viewer = d.me && !d.me.is_guest && !mine ? d.clubs.get(d.me.team_id) : null;
  // Joining this season if a window is open, otherwise next season: the cap that has to fit his new salary.
  const joinSeason = windowOpen ? s.season : s.season + 1;
  const committed = (team: number, yr: number) => [...d.active, ...d.pending].filter((c) => c.team_id === team && c.start_season <= yr && c.end_season >= yr).reduce((t, c) => t + c.salary_k, 0);
  const buy: BuyInfo | null = viewer && d.me ? {
    bank: viewer.bank, windowOpen, maxBuys: s.max_buys, joinSeason, season: s.season, seasonCap: s.season_cap_k, clubName: club.team.name, maxYears: s.max_years,
    used: d.claims.filter((c) => c.buyer_team === d.me!.team_id && c.status !== 'cancelled' && (!s.window_opened_at || c.created_at >= s.window_opened_at)).length,
    capRoom: s.season_cap_k - (windowOpen ? viewer.salary : committed(d.me.team_id, joinSeason)),
  } : null;
  const deadline = s.setup_until ? new Date(s.setup_until).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Australia/Perth' }) : '';
  const uncontracted = [...club.list].filter((pid) => !d.byPlayer.has(pid)).map((pid) => d.players.get(pid)).filter((p): p is NonNullable<typeof p> => !!p);
  // One-year deals (final year, yellow) sit with the rest of the signed list, keeping their yellow fill. Players
  // signed with another club for next season stay here in purple: he still plays for you until deadline day.
  const underContract = [...rows.filter((r) => r.tone === 'red'), ...rows.filter((r) => !r.tone), ...rows.filter((r) => r.tone === 'amber'), ...rows.filter((r) => r.tone === 'moving')];
  const unsignedRows: CtRow[] = uncontracted.map((p) => ({
      id: -p.id, playerId: p.id, name: p.full_name ?? p.name, positions: p.positions ?? [], club: p.afl_club ?? null, age: playerAge(p), avg: p.average ?? null,
      games: p.games ?? 0, salary: null, base: 0, rate: d.rates.get(p.id) ?? 0, start: null, end: null, yearsLeft: 0, tier: 'standard' as const, clause: null,
      status: 'none' as const, statusLabel: setup ? `Unsigned · goes to the draft pool on ${deadline || 'deadline day'}` : 'No contract · free agent', homeGrown: false, extEnd: null, extSalary: null, onAuction: false, dead: 0,
      trend: valueTrend(p), tone: setup ? 'unsigned' as const : 'fa' as const,
    })).sort((a, b) => b.rate - a.rate);
  const faRows: CtRow[] = [...rows.filter((r) => r.tone === 'fa'), ...(setup ? [] : unsignedRows)];
  const provCount = contracts.filter((c) => c.provisional).length;
  // Before the draft the keepers sit under the hard (keeper) cap; once draftees are in, the whole list sits under the soft cap.
  const drafted = club.keptSalary < club.salary;
  const capNow = drafted ? s.season_cap_k : club.keeperCapNow;
  const room = drafted ? capNow - club.salary : club.keeperCapNow - club.keptSalary;

  return (
    <div className="kc-stack">
      {mine && <ContractsTour setup={setup} keeperCap={s.keeper_cap_k} softCap={s.season_cap_k - s.keeper_cap_k} deadline={deadline || 'deadline day'} showButton={!setup} keepers={keeperLabel(s)}
        clause={{ std: s.clause_std_pct, high: s.clause_high_pct, highPrem: s.high_pct, nonePrem: s.none_pct, ktPerK: Number(s.kt_per_k), retain: s.retain_pct ?? 50, levy: s.levy_pct, maxBuys: s.max_buys, maxYears: s.max_years }} />}
      <section className="kc-card cs-card" aria-labelledby="cs-h" data-tour="setup">
        <div className="cs-head">
          <h2 id="cs-h">Contract summary</h2>
          <details className="cs-info">
            <summary aria-label="How contracts work">i</summary>
            <div className="cs-pop">
              {setup ? <>
                <p>Every player starts unsigned. Offer contracts (length and clause) to the players you want for {s.season} and beyond: they become your <b>{keeperLabel(s)} keepers</b>.</p>
                <p>Anyone still unsigned <b>expires on deadline day{deadline ? `, ${deadline}` : ''}</b>. Until then everything is provisional with no KT fees, so undo and try alternatives freely. Lock a contract to make it final.</p>
              </> : <p>Keep {keeperLabel(s)} under the {moneyK(club.keeperCapNow)} keeper cap. Final-year players can be extended; anyone not re-signed becomes a pending free agent when the mid-season window closes.</p>}
              {mine && <TourButton className="kc-btn small" />}
            </div>
          </details>
          {setup && deadline && <span className="fn-pill brass cs-dl">Deadline {deadline}</span>}
          {mine && setup && provCount > 0 && <span className="cs-lock"><LockAllButton teamId={teamId} count={provCount} /></span>}
        </div>
        <div className="cs-grid">
          <div className="cs-k"><span>Keeper spots</span><b className={contracts.length > keeperSpots(s) ? 'kc-down' : undefined}>{contracts.length}<small> / {keeperLabel(s)}</small></b>{setup && provCount > 0 && <em>{provCount} provisional</em>}</div>
          <div className="cs-k"><span>Expiring {s.season}</span><b>{contracts.filter((c) => c.end_season <= s.season).length}</b><em>final year</em></div>
          <div className="cs-k"><span>{s.season + 1} and beyond</span><b>{contracts.filter((c) => c.end_season > s.season).length}</b><em>through {s.season + 1}+</em></div>
          <div className="cs-k"><span>Rookies</span><b>{contracts.filter((c) => c.rookie || c.rookie_slot_season === s.season).length}</b><em>on contract</em></div>
          <div className="cs-k"><span>{s.season} salary</span><b>{moneyK(club.salary)}<small> / {moneyK(capNow)}</small></b><em className={room < 0 ? 'kc-down' : 'kc-up'}>{room < 0 ? `${moneyK(-room)} over` : `${moneyK(room)} room`}</em></div>
        </div>
      </section>
      {canManage && incomingClaims.map((c) => {
        const con = d.active.find((x) => x.id === c.contract_id);
        const p = d.players.get(c.player_id);
        const retain = s.retain_pct ?? 50;
        const fee = Math.floor((c.price_kt * retain) / 100);
        const levy = Math.floor((c.price_kt * s.levy_pct) / 100);
        const offerSal = c.offer_salary_k ?? con?.salary_k ?? 0;
        const offerYrs = c.offer_years ?? (con ? Math.max(1, con.end_season - s.season + 1) : 1);
        const capYear = windowOpen ? s.season : s.season + 1;
        const capAfter = committed(teamId, capYear) - (con?.salary_k ?? 0) + offerSal;
        const keepEnd = capYear + offerYrs - 1;
        const short = fee > club.bank;
        const overCap = capAfter > s.season_cap_k;
        return (
          <section key={c.id} className="kc-card clm-card" aria-labelledby={`clm-${c.id}`}>
            <div className="clm-top">
              <h2 id={`clm-${c.id}`}>Release clause paid</h2>
              <span className="clm-clock"><KcClock endsAt={c.expires_at} /> left</span>
            </div>
            <div className="clm-who">
              <b>{p?.full_name ?? name(c.player_id)}</b>
              <span>{(p?.positions ?? []).join('/')}{p ? ` · ${playerAge(p) ?? ''}` : ''} · {d.teams.find((t) => t.id === c.buyer_team)?.name ?? team(c.buyer_team)} paid {kt(c.price_kt)}</span>
            </div>
            <div className="clm-deals">
              <div><span>His deal now</span><b>{con ? `${money(con.salary_k)} to ${con.end_season}` : '–'}</b></div>
              <div><span>Their offer</span><b>{money(offerSal)} · {offerYrs} yr{offerYrs > 1 ? 's' : ''}</b></div>
            </div>
            <div className="clm-opts">
              <div className="clm-opt">
                <h3>Keep him</h3>
                <p>{fee > 0 ? <>Pay {kt(fee)} ({retain}% of the clause) into the league bank. </> : <>No KT needed. </>}He stays on their terms: {money(offerSal)} to {keepEnd}. {d.teams.find((t) => t.id === c.buyer_team)?.short_code ?? 'They'} get their {kt(c.price_kt)} back.</p>
                <p className="clm-after">Cap {capYear}: {money(capAfter)} of {money(s.season_cap_k)}{overCap ? ' · over the cap' : ''} · Bank after: {kt(club.bank - fee)}</p>
                <RunButton run="match" id={c.id} kind="dark" label={fee > 0 ? `Keep him · ${kt(fee)}` : 'Keep him'} disabled={short || overCap}
                  confirmText={`Keep ${name(c.player_id)}? ${fee > 0 ? `${kt(fee)} leaves your bank for good. ` : ''}His salary becomes ${money(offerSal)} a year, to ${keepEnd}. You can only keep him this way once this season.`} />
                {short && <small className="clm-warn">You need {kt(fee)} and have {kt(club.bank)}.</small>}
                {overCap && <small className="clm-warn">His new salary would take you over the {capYear} cap. Clear room first.</small>}
              </div>
              <div className="clm-opt">
                <h3>Let him go</h3>
                <p>You get {kt(c.price_kt - levy)} now ({kt(c.price_kt)} less the {s.levy_pct}% levy). {windowOpen ? 'The window is open, so he leaves straight away.' : `He plays out ${s.season} with you and moves on deadline day.`}</p>
                <RunButton run="complete" id={c.id} kind="plain" label={`Let him go · +${kt(c.price_kt - levy)}`}
                  confirmText={`Let ${name(c.player_id)} go? You get ${kt(c.price_kt - levy)} now and he ${windowOpen ? 'leaves straight away' : 'moves on deadline day'}.`} />
              </div>
            </div>
            <p className="clm-foot">No answer in 48 hours and he goes, as if you’d let him go.</p>
          </section>
        );
      })}

      {mine && (redraftLeft.length > 0 || draftRookies.length > 0) && !midLive && !midPast && (
        <section className="kc-card brass rd-card" aria-labelledby="rd-h">
          <div className="row-between">
            <h2 id="rd-h">Draft day contracts</h2>
            <details className="cs-info">
              <summary aria-label="How draft day contracts work">i</summary>
              <div className="cs-pop">
                <p><b>Rookie contract:</b> players new to an AFL list this year. Half the round price, one season, no release clause all season, and never a free agent mid-season. Re-sign him at market value less {s.home_grown_pct}% before next deadline day.</p>
                <p><b>Redraft contract:</b> everyone else taken on draft day. The full round price for one season, no release clause until the mid-season window. Sign him before {dayFmt(midOpen)} on a fresh contract to the end of the season (market value less {s.home_grown_pct}% home-grown, your choice of clause, no 12-month lock) or he becomes a free agent when the window opens and rival clubs can poach him. Keep him beyond {s.season} with a normal extension.</p>
                <p><Link href="/league/rules#draft-contracts">All the rules</Link></p>
              </div>
            </details>
          </div>
          {redraftLeft.length > 0 && <>
            <p className="kc-sub" style={{ margin: '4px 0 10px' }}><b style={{ color: 'var(--ink)' }}>{redraftLeft.length} redraft player{redraftLeft.length === 1 ? '' : 's'}</b> become{redraftLeft.length === 1 ? 's' : ''} a free agent when the mid-season window opens on <b style={{ color: 'var(--ink)' }}>{dayFmt(midOpen)}</b> ({Math.max(0, Math.ceil((perthDay(midOpen).getTime() - Date.now()) / 86400000))} days). Sign them from their row below to keep them. Your list manager reminds you 7 days, 48 hours and 24 hours out.</p>
            <div className="rd-list">
              {redraftLeft.sort((a, b) => (d.rates.get(b.player_id) ?? 0) - (d.rates.get(a.player_id) ?? 0)).map((c) => {
                const rate = d.rates.get(c.player_id) ?? 0;
                const one = Math.max(5, Math.round(rate * 1.1 * (100 - s.home_grown_pct) / 100));
                return <div key={c.id} className="rd-row"><b>{name(c.player_id)}</b><span>On {money(c.salary_k)} now</span><span>To end of {s.season}: {money(one)} · market {money(rate)}</span></div>;
              })}
            </div>
            <p className="kc-sub" style={{ margin: '8px 0 0' }}>Cap check: signing all of them to the end of the season adds about {money(redraftLeft.reduce((t, c) => t + Math.max(5, Math.round((d.rates.get(c.player_id) ?? 0) * 1.1 * (100 - s.home_grown_pct) / 100)) - c.salary_k, 0))} to your {s.season} salary ({money(club.salary)} of {money(s.season_cap_k)} now).</p>
          </>}
          {draftRookies.length > 0 && <p className="kc-sub" style={{ margin: '8px 0 0' }}><b style={{ color: 'var(--ink)' }}>{draftRookies.length} rookie contract{draftRookies.length === 1 ? '' : 's'}:</b> {draftRookies.map((c) => name(c.player_id)).join(', ')}. Safe all season, nothing to do until the off-season.</p>}
        </section>
      )}

      {canManage && myRedraftFas.length > 0 && (
        <section className="kc-card" aria-labelledby="rfa-h">
          <div className="row-between"><h2 id="rfa-h">Your free agents · offers</h2><span className="kc-sub">{midLive ? 'Mid-season window: each new offer gives you 48 hours. Accept the offer you like (he moves straight away and you get the KT fee), or match one at its terms to keep him. Do nothing and the best offer signs him.' : `He stays with you until deadline day. Accept an offer (he moves on deadline day and the KT is yours) or match one to keep him on its terms. While no offers are on the table you can sign him yourself (${s.home_grown_pct}% home-grown).`}</span></div>
          {myRedraftFas.map((f) => {
            const offers = d.offersOnMine.filter((o) => o.fa_id === f.id);
            const con = contracts.find((c) => c.player_id === f.player_id);
            return (
              <div key={f.id} style={{ marginTop: 14 }}>
                <div className="row-between"><strong>{name(f.player_id)}</strong><span className="kc-sub">Market {money(d.rates.get(f.player_id) ?? 0)} · {con ? `on ${money(con.salary_k)}` : 'unsigned, released on deadline day'} · {offers.length} offer{offers.length === 1 ? '' : 's'}{f.match_by && <> · <KcClock endsAt={f.match_by} /> to answer</>}</span></div>
                {!offers.length ? <p className="kc-sub">No offers yet. {con ? `Sign him to the end of ${s.season} from his row below and he’s safe.` : ''}</p> : offers.map((o) => {
                  const sal = Math.round(o.salary_k * (1 + (o.tier === 'high' ? s.high_pct : o.tier === 'none' ? s.none_pct : 0) / 100));
                  const capAfter = club.salary - (con?.salary_k ?? 0) + sal;
                  return (
                    <div key={o.id} className="kc-match">
                      <div className="kc-match-top">
                        <span><b>{team(o.team_id)}</b> offers {o.years} × {money(sal)} · {o.tier === 'none' ? 'no clause' : o.tier === 'high' ? 'high clause' : 'standard clause'}{o.sweet_kt > 0 ? <> · <b>{kt(o.sweet_kt)}</b> to you</> : null}{o.pick_ids?.length ? ` · ${o.pick_ids.length} pick${o.pick_ids.length > 1 ? 's' : ''}` : ''}</span>
                        {o.id === f.match_offer && <span className="kc-tag std">Best offer</span>}
                      </div>
                      <div className="kc-match-acts">
                        <RunButton run="complete-fa" id={o.id} small kind="plain" label={`Accept · +${kt(o.sweet_kt)}`} confirmText={`${name(f.player_id)} signs with ${team(o.team_id)} for ${o.years} year${o.years > 1 ? 's' : ''} at ${money(sal)}. You get the ${kt(o.sweet_kt)} fee. ${midLive || f.match_by ? 'He moves straight away.' : 'He moves on deadline day.'} Every other offer is refunded.`} />
                        <MatchRedraftButton faId={f.id} offerId={o.id} disabled={capAfter > s.season_cap_k} label={`Match · ${o.years} × ${money(sal)}`} confirmText={`Keep ${name(f.player_id)} on ${team(o.team_id)}’s terms: ${o.years} year${o.years > 1 ? 's' : ''} at ${money(sal)} from ${s.season} (no home-grown discount when matching). Cap after: ${money(capAfter)} of ${money(s.season_cap_k)}.`} />
                      </div>
                      {capAfter > s.season_cap_k && <p className="kc-sub" style={{ margin: 0 }}>Matching takes you over the cap. Clear {money(capAfter - s.season_cap_k)} first.</p>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>
      )}

      {canManage && myPendingFas.length > 0 && (
        <section className="kc-card" aria-labelledby="pfa-h">
          <div className="row-between"><h2 id="pfa-h">Pending free agents · offers in</h2><span className="kc-sub">Each free agent gets one week of offers, listed on the Trademarket. You can match the best offer any time before the week ends (he stays on those terms) or let him go (you get the fee, he finishes {s.season} with you and moves on deadline day). When the week ends, the best offer signs him.</span></div>
          {myPendingFas.map((f) => {
            const offers = d.offersOnMine.filter((o) => o.fa_id === f.id);
            // Until the match columns exist (migration 0064), fall back to the best offer and a plain accept.
            const legacy = !('match_offer' in f);
            const top = offers.find((o) => o.id === f.match_offer) ?? (legacy ? offers[0] ?? null : null);
            return (
              <div key={f.id} style={{ marginTop: 14 }}>
                <div className="row-between"><strong>{name(f.player_id)}</strong><span className="kc-sub">Market {money(d.rates.get(f.player_id) ?? 0)} · {offers.length} offer{offers.length === 1 ? '' : 's'}</span></div>
                {!top ? <p className="kc-sub">No offers yet. If nobody bids, he’s an open free agent from Free Agent Day.</p> : (
                  <div className="kc-match">
                    <div className="kc-match-top">
                      <span><b>{team(top.team_id)}</b> offers {top.years} × {money(top.salary_k)} · {top.tier === 'none' ? 'no clause' : top.tier === 'high' ? 'high clause' : 'standard clause'} · <b>{kt(top.sweet_kt)}</b> fee to you</span>
                      {f.match_by && <span className="kc-tag std">Week ends in <KcClock endsAt={f.match_by} /></span>}
                    </div>
                    <div className="kc-match-acts">
                      <RunButton run="complete-fa" id={top.id} small kind="plain" label={`Let him go · +${kt(top.sweet_kt)}`} confirmText={`${name(f.player_id)} signs with ${team(top.team_id)}. You get the ${kt(top.sweet_kt)} fee now, he plays out ${s.season} with you, then moves on deadline day.`} />
                      {!legacy && <RunButton run="match-fa" id={f.id} small kind="sage" label={`Match · ${top.years} × ${money(top.salary_k)}`} confirmText={`Keep ${name(f.player_id)} on ${team(top.team_id)}’s terms: ${top.years} year${top.years > 1 ? 's' : ''} at ${money(top.salary_k)} from ${s.season + 1}. No fee changes hands.`} />}
                    </div>
                    {offers.length > 1 && <p className="kc-sub" style={{ margin: 0 }}>{offers.length - 1} lower offer{offers.length > 2 ? 's' : ''} refunded whichever way you go.</p>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {(arriving.length > 0 || departing.length > 0 || outgoingClaims.length > 0) && (
        <section className="kc-card" aria-labelledby="mv-h">
          <h2 id="mv-h">Moving at season end</h2>
          <div className="kc-grid" style={{ marginTop: 10 }}>
            {arriving.map((p) => <div key={`a${p.id}`} className="kc-kv"><span>In: <b style={{ color: 'var(--ink)' }}>{name(p.player_id)}</b></span><strong className="kc-up">{money(p.salary_k)} to {p.end_season}</strong></div>)}
            {departing.map((p) => <div key={`d${p.id}`} className="kc-kv"><span>Out: <b style={{ color: 'var(--ink)' }}>{name(p.player_id)}</b> to {team(p.team_id)}</span><strong className="kc-down">{money(p.salary_k)}</strong></div>)}
            {outgoingClaims.map((c) => <div key={`c${c.id}`} className="kc-kv"><span>Clause paid: <b style={{ color: 'var(--ink)' }}>{name(c.player_id)}</b>, waiting on {team(c.seller_team)}</span><strong><KcClock endsAt={c.expires_at} /></strong></div>)}
          </div>
        </section>
      )}


      {mine && draftRequests.length > 0 && (
        <section className="kc-card brass" aria-labelledby="dr-h">
          <div className="row-between">
            <h2 id="dr-h">Contract requests</h2>
            <span className="fn-pill brass">{draftRequests.length} draftee{draftRequests.length === 1 ? '' : 's'}</span>
          </div>
          <p className="kc-sub" style={{ margin: '4px 0 10px' }}>Your draftees have no clause until the mid-season window. Set each one before it opens, or he defaults to a standard clause priced off his market value then.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {draftRequests.map((c) => (
              <DraftRequest key={c.id} contractId={c.id} name={name(c.player_id)} rookie={c.rookie} base={c.base_k} rate={d.rates.get(c.player_id) ?? 0}
                years={`${c.end_season - c.start_season + 1} yr${c.end_season > c.start_season ? 's' : ''} to ${c.end_season}`} settings={s} />
            ))}
          </div>
        </section>
      )}

      <section className="kc-card ct2-card" aria-labelledby="ct-h" data-tour="contracts">
        <div className="row-between" style={{ marginBottom: 10 }}>
          <h2 id="ct-h">Contracts</h2>
          {windowOpen && <span className="kc-tag exp">Window open · clause levels locked</span>}
        </div>
        <ContractsTable title="Under contract" note="Everyone signed, including extensions. Red: a club has paid his release clause, decide within 48 hours. Light yellow: final year, re-sign before it runs out. Purple: departing, signed with another club for next season and plays for you until deadline day." rows={underContract} settings={s} years={years} canManage={canManage} mine={mine} windowOpen={windowOpen} buy={buy} deadline={setup ? deadline : null} />
      </section>

      <section className="kc-card rk-card" id="rookie" aria-labelledby="rk-h" data-tour="rookie">
        <div className="row-between">
          <h2 id="rk-h">{s.season} rookie slot</h2>
          <span className={`fn-pill ${rookieLocked ? 'dn' : 'brass'}`}>{rookieLocked ? 'Locked' : dropDay ? `Locks ${dropDay}` : 'Cap-free'}</span>
        </div>
        <p className="kc-sub" style={{ margin: '4px 0 10px' }}>
          {rookie ? <><b style={{ color: 'var(--ink)' }}>{name(rookie.player_id)}</b> · {money(rookie.salary_k)} off your cap this season.</> : 'Empty. Pick one player with 10 or fewer games; his salary doesn’t count to your cap this season.'}
          {' '}Set it by the contract deadline{dropDay ? ` (${dropDay})` : ''}.
        </p>
        {canManage && <RookiePicker season={s.season} current={rookie?.player_id ?? null} options={rookieOptions} locked={rookieLocked} />}
      </section>

      <section className="kc-card ct2-card" aria-label="Unsigned and free agents" data-tour="unsigned">
        {setup && (
          <ContractsTable title="Unsigned" note="Amber: on your list, not signed yet. Tap a player to offer him a contract." info={<>
            <p><b>Unsigned:</b> on your list, but not on a contract yet. Sign him before the contract deadline{deadline ? ` (${deadline})` : ''} to keep him.</p>
            <p>Setup signings get the {s.home_grown_pct}% home-grown discount, and they’re provisional until the deadline, so you can undo for free.</p>
            <p>Still unsigned at the deadline? He becomes a free agent and goes into the draft pool.</p>
          </>} rows={unsignedRows} settings={s} years={years} canManage={canManage} mine={mine} windowOpen={windowOpen} buy={buy} empty="Everyone’s signed." />
        )}
        <ContractsTable title="Free agents" note="Blue: free agent, any club can offer. Red: release clause paid, waiting on a match." info={<>
          <p><b>Free agent:</b> not on a contract with any club. Any coach can offer him a contract at any time.</p>
          <p>He’s listed on the Trademarket for one week. The best offer wins, unless his old club matches. He signs at the end of the week and moves on deadline day.</p>
          <p>No home-grown discount: full market price. Unsigned players become free agents at the contract deadline and go into the draft pool.</p>
        </>} rows={faRows} settings={s} years={years} canManage={canManage} mine={mine} windowOpen={windowOpen} buy={buy} empty="No free agents." />
        <p className="kc-sub" style={{ marginTop: 10 }}>Draft day prices: round 1 {money(s.draft_r1_k ?? 30)}, round 2 {money(s.draft_r2_k ?? 20)}, round 3 on {money(s.draft_r3_k ?? 10)}. Rookies (new to an AFL list) half that on a rookie contract; everyone else on a redraft contract. Both run one season, locked in. <Link href="/league/rules#draft-contracts">Rules</Link>{mine && <> · <Link href={`/clubhouse/${teamId}?view=finances`}>Cap &amp; lock-in →</Link></>}</p>
      </section>
    </div>
  );
}
