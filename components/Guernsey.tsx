'use client';
// Player circle as a crop of the club's home guernsey: the pattern plus a V-neck, inside a gold ring.
// This round's holo players (Premium: their club's top scorer last round) get a moving foil sweep and glints.
import { GUERNSEY } from '@/lib/guernseys';
import { guernseyBody as body } from '@/lib/guernsey-svg';
import { clubFoil } from '@/lib/holo';
import { useHoloClub } from '@/components/PlanContext';


export function Guernsey({ club, size = 18, name, ring = true, title }: { club: string | null | undefined; size?: number; name?: string | null; ring?: boolean; title?: string }) {
  const g = club ? GUERNSEY[club] : undefined;
  const holoClub = useHoloClub(name);
  const f = holoClub ? clubFoil(holoClub) : undefined;
  const neckIn = g ? (g.p === 'yoke' || g.p === 'split' || g.p === 'diag' ? g.a === '#ffffff' ? g.b : g.a : g.a) : '#c9cfc7';
  const neckEdge = g ? (g.p === 'yoke' ? g.c ?? '#ffffff' : g.b) : '#e4e8e1';
  const showRing = ring && size >= 14;
  return (
    <span className={`gsy ${f ? 'holo' : ''}`} style={{ width: size, height: size }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} title={title}>
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        {g ? body(g) : <rect width="40" height="40" fill="#d9ddd6" />}
        {g && <><path d="M13 0 L20 10 L27 0Z" fill={neckIn} /><path d="M12.5 0 L20 11.5 L27.5 0" fill="none" stroke={neckEdge} strokeWidth="2" /></>}
      </svg>
      {f && <><i className="gsy-foil holo-anim" style={{ background: f.sweep, backgroundSize: '280% 280%' }} /><i className="gsy-glint holo-anim" style={{ background: `radial-gradient(circle, ${f.glint[0]} 0 0.7px, transparent 1.2px) 0 0 / 7px 7px, radial-gradient(circle, ${f.glint[1]} 0 0.6px, transparent 1.1px) 3px 4px / 9px 9px` }} /></>}
      {showRing && <i className="gsy-ring" />}
    </span>
  );
}
