import { ClubDot } from '@/components/bits';
import { CLUBS } from '@/lib/clubs';
import type { Spell } from '@/lib/player-extra';

/** The AFL clubs he's played for: a bar across his career, then games, average and best season at each. */
export function ClubHistory({ spells, now, season, pick }: { spells: Spell[]; now: string | null; season: number; pick: number | null }) {
  const last = spells[spells.length - 1];
  const moved = now && now !== last[0] && CLUBS[now] ? now : null;   // joined a new club, no games there yet
  const games = spells.reduce((t, s) => t + s[3], 0), clubs = new Set([...spells.map((s) => s[0]), ...(moved ? [moved] : [])]).size;
  const col = (c: string) => CLUBS[c]?.a ?? '#9aa39b';
  return (
    <section className="pc-card">
      <h3><span>AFL clubs</span><small>{clubs} club{clubs === 1 ? '' : 's'} · {games} game{games === 1 ? '' : 's'}</small></h3>
      <div className="ch-bar" aria-hidden="true">{spells.map((s, i) => <i key={i} style={{ flex: s[2] - s[1] + 1, background: col(s[0]) }} />)}{moved && <i style={{ flex: 1, background: col(moved) }} />}</div>
      <div className="ch-yrs"><span>{spells[0][1]}</span><span>{moved ? season + 1 : last[2]}</span></div>
      {spells.map((s, i) => (
        <div key={i} className="ch-row">
          <ClubDot code={s[0]} size={42} />
          <div><b>{CLUBS[s[0]]?.name ?? s[0]}</b><span>{s[1] === s[2] ? s[1] : `${s[1]} to ${s[2]}`}{i === 0 && pick ? ` · drafted pick ${pick}` : ''}</span></div>
          <div><b>{s[3]}</b><span>game{s[3] === 1 ? '' : 's'}</span></div><div><b>{s[4].toFixed(1)}</b><span>average</span></div><div><b>{s[6].toFixed(1)}</b><span>best, {s[5]}</span></div>
        </div>
      ))}
      {moved && <div className="ch-row"><ClubDot code={moved} size={42} /><div><b>{CLUBS[moved].name}</b><span>From {season + 1}</span></div><div><b>–</b><span>games</span></div><div><b>–</b><span>average</span></div><div><b>–</b><span>best</span></div></div>}
    </section>
  );
}
