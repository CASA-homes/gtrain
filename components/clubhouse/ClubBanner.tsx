// Clubhouse banner: the club's own colour as the base, KeeperHQ gold pinstripes, a gold top edge, a green keyline
// and the club initials as a watermark. Identity on the left; four stats; KT bank and Salary (with a cap pill and bar);
// the club settings cog on the right.
import { TeamBadge } from '@/components/bits';
import { ClubLogoEditor } from '@/components/ClubLogoEditor';
import { ClubSettings } from '@/components/ClubSettings';
import type { Team } from '@/lib/data';
import './banner.css';

/** salary: the whole list this season (soft cap). kept: the players kept into it, without this season's draftees (hard cap). */
export type CapState = { salary: number; kept?: number; hard: number; soft: number } | null;

const fmtK = (k: number) => `$${Math.round(k).toLocaleString('en-AU')}k`;
const shortKt = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : n.toLocaleString('en-AU'));

/** True for light club colours (yellow, sky, white), which get a deeper shade so white text and gold stay readable. */
function isLight(hex?: string | null) {
  const m = hex?.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
}

export function capStatus(c: NonNullable<CapState>) {
  const kept = c.kept ?? c.salary;
  if (c.salary > c.soft) return { tone: 'r' as const, label: 'Over soft cap', note: `${fmtK(c.salary - c.soft)} over soft` };
  if (kept > c.hard) return { tone: 'r' as const, label: 'Over hard cap', note: `${fmtK(kept - c.hard)} over hard` };
  if (kept >= c.hard * 0.95) return { tone: 'y' as const, label: 'Near cap', note: `${fmtK(c.hard - kept)} to hard` };
  // Once the draft is in, what's left under the soft cap is what matters.
  if (kept < c.salary) return { tone: 'g' as const, label: 'Within cap', note: `${fmtK(c.soft - c.salary)} to soft` };
  return { tone: 'g' as const, label: 'Within cap', note: `${fmtK(c.hard - kept)} to hard` };
}

export function ClubBanner({ team, premierships, rank, squadValue, contracted, squad, bank, cap, season, canEdit }: {
  team: Team; premierships: number[]; rank: number; squadValue: number | null;
  contracted: { n: number; limit: number } | null; squad: { n: number; limit: number };
  bank: number | null; cap: CapState; season: number; canEdit: boolean;
}) {
  const st = cap ? capStatus(cap) : null;
  const scale = cap ? Math.max(cap.soft, cap.salary) || 1 : 1;
  const over = contracted && contracted.n > contracted.limit;
  const style = team.colour ? ({ '--club': team.colour } as React.CSSProperties) : undefined;
  const stats = (
    <div className="cb-stats">
      <div className="cb-st"><span>Power rank</span><b>#{rank}</b></div>
      <div className="cb-st" title="Every player on the list at market value"><span>Squad value</span><b>{squadValue != null ? (squadValue >= 1000 ? `$${(squadValue / 1000).toFixed(2)}M` : `$${Math.round(squadValue)}k`) : '–'}</b></div>
      {contracted && <div className={`cb-st ${over ? 'bad' : ''}`} title={`Players contracted to the end of ${season} or longer. The limit is ${contracted.limit} on deadline day.`}><span>Contracted</span><b>{contracted.n}<small> / {contracted.limit}</small></b></div>}
      <div className="cb-st"><span>Squad</span><b>{squad.n}<small> / {squad.limit}</small></b></div>
    </div>
  );
  return (
    <section className={`cb ${isLight(team.colour) ? 'light' : ''}`} style={style} aria-label={`${team.name} club banner`}>
      <div className="cb-deco" data-w={team.short_code} aria-hidden="true" />
      <div className="cb-id">
        <span className="cb-crest">
          <TeamBadge code={team.short_code} logo={team.logo_url} size={60} dark={false} />
          {canEdit && <span className="cb-logo-edit"><ClubLogoEditor teamId={team.id} hasLogo={!!team.logo_url} icon /></span>}
        </span>
        <div className="cb-nm">
          <h1>{team.name}</h1>
          <p>{premierships.length > 0 && <b>Premiers {premierships.join(' · ')}</b>}{team.coach_name && <span>Coach {team.coach_name.split(' ')[0]}</span>}</p>
        </div>
        {canEdit && <span className="cb-cog-mob"><ClubSettings cog teamId={team.id} colour={team.colour ?? null} hidden={team.clubhouse_hide ?? []} /></span>}
      </div>
      <div className="cb-sp" />
      <div className="cb-stats-wrap">{stats}</div>
      <div className="cb-money">
        <div className="cb-tile cb-kt"><div className="cb-row"><span>KT bank</span></div><div className="cb-row"><b>{bank != null ? shortKt(bank) : '–'}</b></div><div className="cb-bar-sp" /></div>
        <div className="cb-tile cb-sal">
          <div className="cb-row"><span>Salary {season}</span>{st && <em className={`cb-pill ${st.tone}`}><i />{st.label}</em>}</div>
          <div className="cb-row"><b>{cap ? fmtK(cap.salary) : '–'}</b>{st && <span className="cb-to">{st.note}</span>}</div>
          {cap && (
            <div className="cb-bar" title={`Hard cap ${fmtK(cap.hard)} · soft cap ${fmtK(cap.soft)}`}>
              <i className={st?.tone} style={{ width: `${Math.min(100, (cap.salary / scale) * 100)}%` }} />
              <em style={{ left: `${(cap.hard / scale) * 100}%` }} />
              <u style={{ left: `${(cap.soft / scale) * 100}%` }} />
            </div>
          )}
        </div>
      </div>
      {canEdit ? <span className="cb-cog-desk"><ClubSettings cog teamId={team.id} colour={team.colour ?? null} hidden={team.clubhouse_hide ?? []} /></span> : <span />}
    </section>
  );
}
