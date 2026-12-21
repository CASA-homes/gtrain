import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KcHeader } from '@/components/contracts/KcHeader';
import { DeadlineControl, DraftKindButton, FaDeadlineControl, ReleaseButton, RunButton, SettingsForm, WindowControl } from '@/components/contracts/client';
import { CommishFinances, type CfClub, type CfShare } from '@/components/contracts/CommishFinances';
import { createClient } from '@/lib/supabase/server';
import { getContracts, kt, moneyK, releaseCost } from '@/lib/contracts';
import { keeperLabel, keeperSpots } from '@/lib/keepers';

export const dynamic = 'force-dynamic';

export default async function ContractsAdmin() {
  const d = await getContracts();
  if (!d.me?.is_commish) redirect('/contracts');
  const s = d.settings;
  const supabase = await createClient();
  const cfClubs = ((await supabase.rpc('kc_commish_finances')).data ?? []) as CfClub[];
  const shRows = ((await supabase.from('kc_shares').select('team_id, player_id, qty, cost_kt, players(name, full_name)')).data ?? []) as unknown as { team_id: number; player_id: number; qty: number; cost_kt: number; players: { name: string; full_name: string | null } | null }[];
  const cfShares: CfShare[] = shRows.map((r) => ({ team_id: r.team_id, player_id: r.player_id, qty: r.qty, cost_kt: r.cost_kt, name: r.players?.full_name ?? r.players?.name ?? `Player ${r.player_id}` }));
  const room = s ? ((await supabase.from('draft_room').select('starts_at, status').eq('year', s.season).maybeSingle()).data as { starts_at: string | null; status: string } | null) : null;
  const draftAt = room?.starts_at ?? null;
  // The contracted limit is a deadline-day rule; once this season's draft is posted, lists fill to full size.
  const draftPosted = room?.status === 'posted';
  return (
    <div className="kc-page">
      <KcHeader settings={s} tab="admin" myTeamId={d.me.team_id} isCommish crumb="Keeper HQ / Contracts" title="Commish controls"
        sub="Set up the season, run the windows, and tune the numbers. Every change is logged in Deals." />
      <div className="kc-wrap">
        {!d.ready || !s ? (
          <section className="kc-card brass">
            <h2>1. Set up the shadow season</h2>
            <p className="kc-sub" style={{ color: '#6e5220' }}>Creates a contract for every kept player and a 1,000 KT starting bank for every club. If any club would start over the keeper cap, the caps rise until everyone fits.</p>
            <div style={{ marginTop: 12 }}><RunButton run="seed" label="Set up contracts" confirmText="Set up contracts for every club now?" /></div>
          </section>
        ) : (
          <>
            <div className="kc-grid">
              <section className="kc-card"><div className="kc-stat"><span>Contracts</span><b>{d.active.length}</b><em>{d.pending.length} signed for next season</em></div></section>
              <section className="kc-card"><div className="kc-stat"><span>Open auctions</span><b>{d.auctions.length}</b><em>{d.auctions.filter((a) => new Date(a.ends_at) <= new Date()).length} ready to settle</em></div></section>
              <section className="kc-card"><div className="kc-stat"><span>Free agents</span><b>{d.freeAgents.length}</b><em>{d.freeAgents.reduce((a, f) => a + f.offers, 0)} offers tabled</em></div></section>
              <section className="kc-card"><div className="kc-stat"><span>Tokens in the league</span><b>{kt(d.totalKt)}</b><em>{s.start_kt.toLocaleString('en-AU')} KT a club to start</em></div></section>
            </div>
            {(() => {
              // Clubs with more players contracted into the coming season than the keeper limit. Before deadline day it's
              // the coach's job; after it, the commish releases the player the coach picks.
              const limit = keeperSpots(s);
              const over = draftPosted ? [] : [...d.clubs.values()].filter((c) => c.keptNow > limit);
              if (!over.length) return null;
              const passed = !!s.setup_until && new Date(s.setup_until) <= new Date();
              return (
                <section className={`kc-card ${passed ? 'warn' : ''}`} id="over-limit" aria-labelledby="ol-h">
                  <h2 id="ol-h">Over the contracted limit</h2>
                  <p className="kc-sub">{passed
                    ? `Deadline day has passed. Each club below has more than ${limit} players contracted into ${s.season}. Ask the coach which player to let go, then delist him here. The club pays the usual dead money and fee.`
                    : `These clubs have more than ${limit} players contracted into ${s.season}. They have until deadline day to release or trade. After that, you delist the player each coach picks.`}</p>
                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {over.map((c) => {
                      const rows = d.active.filter((x) => x.team_id === c.team.id && x.start_season <= s.season && x.end_season >= s.season)
                        .sort((a, b) => a.salary_k - b.salary_k);
                      return (
                        <details key={c.team.id} className="kc-ol">
                          <summary><b>{c.team.name}</b> · {c.keptNow} contracted, {c.keptNow - limit} over · coach {c.team.coach_name}</summary>
                          <div className="kc-ol-list">
                            {rows.map((x) => {
                              const cost = releaseCost(s, x);
                              return (
                                <div key={x.id} className="kc-ol-row">
                                  <span>{d.players.get(x.player_id)?.name ?? `Player ${x.player_id}`}</span>
                                  <span className="muted">{moneyK(x.salary_k)} to {x.end_season}</span>
                                  {passed ? <ReleaseButton contractId={x.id} name={d.players.get(x.player_id)?.name ?? 'him'} dead={cost.now} later={cost.later} laterYears={cost.laterYears} fee={cost.fee} /> : <span />}
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </section>
              );
            })()}
            <section className="kc-card" aria-labelledby="kd-h">
              <h2 id="kd-h">Key dates</h2>
              <p className="kc-sub">The contract deadline is the last day to sign or delist. At the deadline, anyone unsigned goes into the draft pool, and from then until the draft players only move by trade (player for player). It’s one month before the draft unless you pick another date.</p>
              <div style={{ marginTop: 12 }}>{s.unsigned_swept_at ? <p className="kc-sub">Passed. Unsigned players went to the draft pool on {new Date(s.unsigned_swept_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Australia/Perth' })}.</p> : <DeadlineControl current={s.setup_until} custom={!!s.deadline_custom} draftAt={draftAt} />}</div>
            </section>
            <section className="kc-card" aria-labelledby="dr-h">
              <h2 id="dr-h">Draft day</h2>
              <p className="kc-sub">After the draft, every uncontracted squad player signs a one-season draft day contract: round 1 ${s.draft_r1_k ?? 30}k, round 2 ${s.draft_r2_k ?? 20}k, round 3 on ${s.draft_r3_k ?? 10}k (from the draft room; anyone not found is priced as round 3). Players new to an AFL list get a <b>rookie contract</b> at half price, safe all season. Everyone else gets a <b>redraft contract</b>: no clause until the mid-season window, then a free agent unless his club signs him. <Link href="/league/rules#draft-contracts">Rules</Link></p>
              <div style={{ marginTop: 12 }}><RunButton run="draftees" label="Sign draftees" kind="dark" confirmText="Put every uncontracted squad player on a one-season draft day contract (rookie or redraft)?" /></div>
              {(() => {
                const dc = d.active.filter((c) => c.how === 'draft' && c.start_season === s.season && (c.rookie || c.redraft));
                if (!dc.length) return null;
                return (
                  <details style={{ marginTop: 12 }}>
                    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{dc.length} draft day contracts · fix rookie / redraft</summary>
                    <p className="kc-sub">Rookie means new to an AFL list this year (national draft, SSP and similar). Switch anyone the site got wrong; his salary is re-priced from his pick.</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {dc.sort((a, b) => a.team_id - b.team_id || b.salary_k - a.salary_k).map((c) => (
                        <div key={c.id} className="row-between" style={{ gap: 8, fontSize: 13, borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                          <span><b>{d.players.get(c.player_id)?.name ?? c.player_id}</b> · {d.teams.find((t) => t.id === c.team_id)?.short_code ?? ''} · {c.rookie ? 'Rookie' : 'Redraft'} ${c.salary_k}k</span>
                          <DraftKindButton contractId={c.id} rookie={c.rookie} name={d.players.get(c.player_id)?.name ?? 'him'} />
                        </div>
                      ))}
                    </div>
                  </details>
                );
              })()}
            </section>
            <section className="kc-card" aria-labelledby="ms-h">
              <h2 id="ms-h">End of mid-season window</h2>
              <p className="kc-sub">{s.midseason_at ? `Started ${new Date(s.midseason_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}. ${d.freeAgents.filter((f) => f.kind === 'pending').length} pending free agents.` : 'Happens automatically when you close the mid-season window: every final-year player not re-signed (draftees too) becomes a free agent and loses his clause. Use this only if the window closed on its timer.'}</p>
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {!s.midseason_at && <RunButton run="midseason" label="Make final-year players free agents" kind="dark" confirmText="Make every un-signed final-year player a free agent now? This can't be undone this season." />}
                <WindowControl settings={s} />
              </div>
            </section>
            <section className="kc-card" aria-labelledby="fa-h">
              <h2 id="fa-h">Free agency</h2>
              <p className="kc-sub">Give every open free agent a closing time. After it passes anyone can close a player’s offers; you can close any time from the <Link href="/market/free-agents">free agents page</Link>.</p>
              <div style={{ marginTop: 12 }}><FaDeadlineControl /></div>
            </section>
            <section className="kc-card" aria-labelledby="rf-h" id="rf-h-card">
              <h2 id="rf-h">Club finances (KT)</h2>
              <p className="kc-sub">Give or take KT, rewind a term deposit or a loan, or reset a club to the starting bank. Every change goes on that club’s token record as a “Commish:” entry.</p>
              <div style={{ marginTop: 12 }}><CommishFinances clubs={cfClubs} startKt={s.start_kt ?? 1000} shares={cfShares} /></div>
            </section>
            <section className="kc-card" aria-labelledby="set-h">
              <h2 id="set-h">League numbers</h2>
              <p className="kc-sub">Caps in $1,000s. Changes apply straight away.</p>
              <div style={{ marginTop: 12 }}><SettingsForm settings={s} /></div>
            </section>
            <section className="kc-card warn" aria-labelledby="ro-h">
              <h2 id="ro-h">End of season: roll over to {s.season + 1}</h2>
              <p className="kc-sub">Every club must be within its keeper cap (or the allowed deficit) and {keeperLabel(s)} keepers. Contracts ending in {s.season} expire; anyone not re-signed becomes an open free agent; everyone agreed to move joins their new club; every club gets the season top-up (set on League economy). Pay out the league bank on League economy before you roll over. Close the window first. This can’t be undone.</p>
              <div style={{ marginTop: 12 }}><RunButton run="rollover" label={`Start ${s.season + 1}`} kind="plain" confirmText={`Roll over to ${s.season + 1}? This can't be undone.`} /></div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
