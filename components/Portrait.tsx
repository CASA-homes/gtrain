// Player icon. Round (lists): a crop of the club guernsey in a gold ring. Square (player page): a sleeveless AFL-style guernsey in the club's colours and pattern, with trim on the neck and armholes,
// the club's code on the chest and his shirt number when known. No player's likeness, and every player (rookies
// included) gets the same finished look. `shape` sets the backing: round chip for lists, rounded square on the player
// page. The holo version (Premium: the club's top scorer last round) sits on a foil backing with a sweep.
import { GUERNSEY } from '@/lib/guernseys';
import { guernseyBody } from '@/lib/guernsey-svg';
import type { Foil } from '@/lib/holo';

// Guernsey outline in a 40×40 box: V-neck, shoulder straps, deep armholes, straight body.
const BODY = 'M15 2.6 C16.2 6.2 17.9 8.2 20 8.2 C22.1 8.2 23.8 6.2 25 2.6 L28.6 3.4 C28 10.2 29.4 15.8 32.6 18.4 L32.4 38.4 Q20 39.6 7.6 38.4 L7.4 18.4 C10.6 15.8 12 10.2 11.4 3.4 Z';
const NECK = 'M15 2.6 C16.2 6.2 17.9 8.2 20 8.2 C22.1 8.2 23.8 6.2 25 2.6';
const ARM_L = 'M11.4 3.4 C12 10.2 10.6 15.8 7.4 18.4';
const ARM_R = 'M28.6 3.4 C28 10.2 29.4 15.8 32.6 18.4';

const light = (hex: string) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 160; };

export function Portrait({ club, size = 36, shape = 'round', ring = true, holo, label, no }: {
  /** AFL shirt number, shown on the chest */ no?: number | null;
  club: string | null | undefined; size?: number | string; shape?: 'round' | 'square'; ring?: boolean; holo?: Foil | null; label?: string;
}) {
  // Every guernsey has the same outline, so a shared clip id is safe even when it repeats on a page.
  const id = 'khq';
  const g = club ? GUERNSEY[club] : undefined;
  const n = typeof size === 'number' ? size : 36;
  const radius = shape === 'round' ? '50%' : `${Math.round(n * 0.16)}px`;
  // Trim: the club's collar colour, else its second colour (or third when the second is white on a light body).
  const trim = g ? g.collar ?? (g.b === '#ffffff' && g.c ? g.c : g.b) : '#9aa39c';
  const ink = g && light(g.a) ? '#111' : '#fff';
  // Square cards sit on a soft gold glow: pale in the middle, deeper gold at the band.
  const backing = holo ? holo.frame : ring ? 'radial-gradient(circle at 35% 25%, #fffbe8 0%, #f6e2a3 30%, #e0b858 70%, #b8862b 100%)' : 'transparent';
  const big = n >= 44;
  if (shape === 'round') {
    // Lists: a crop of the club's guernsey with a V-neck inside a gold ring (the players-page look). Just the gold border, no fill; the shirt number shows only at profile size.
    const neckIn = g ? (g.p === 'yoke' || g.p === 'split' || g.p === 'diag' ? g.a === '#ffffff' ? g.b : g.a : g.a) : '#c9cfc7';
    const neckEdge = g ? (g.p === 'yoke' ? g.c ?? '#ffffff' : g.b) : '#e4e8e1';
    return (
      <span className={`gsy ptr ${holo ? 'holo' : ''}`} style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">
          {g ? guernseyBody(g) : <rect width="40" height="40" fill="#d9ddd6" />}
          {g && <><path d="M13 0 L20 10 L27 0Z" fill={neckIn} /><path d="M12.5 0 L20 11.5 L27.5 0" fill="none" stroke={neckEdge} strokeWidth="2" /></>}
          {/* Shirt number: profile size only (lists stay plain). See-through white with a thin dark edge so it reads on white and striped jumpers. */}
          {no != null && n >= 48 && <text x="20" y="29.5" textAnchor="middle" fontSize={no >= 10 ? 15.8 : 18} fontWeight="900" fill="#fff" fillOpacity=".7" stroke="rgb(0 0 0 / .5)" strokeWidth="1" fontFamily="var(--font), system-ui, sans-serif" style={{ paintOrder: 'stroke' }}>{no}</text>}
        </svg>
        {holo && <i className="gsy-foil holo-anim" style={{ background: holo.sweep, backgroundSize: '280% 280%' }} />}
        {ring && n >= 14 && <i className="gsy-ring" />}
      </span>
    );
  }
  return (
    <span className={`ptr ptr-sq${holo ? ' ptr-holo' : ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, borderRadius: radius, background: backing, display: 'inline-block', flex: 'none', position: 'relative', boxSizing: 'border-box', overflow: 'hidden' }}>
      {ring && !holo && <i className="ptr-shine" style={{ borderRadius: radius }} />}
      <svg viewBox="0 0 40 40" width="100%" height="100%" style={{ display: 'block', position: 'relative' }}>
        <defs><clipPath id={`g${id}`}><path d={BODY} /></clipPath></defs>
        <g clipPath={`url(#g${id})`}>{g ? guernseyBody(g) : <rect width="40" height="40" fill="#c9cfc7" />}</g>
        <path d={BODY} fill="none" stroke="rgb(0 0 0 / .28)" strokeWidth=".6" />
        <path d={NECK} fill="none" stroke={trim} strokeWidth="1.9" strokeLinecap="round" />
        <path d={ARM_L} fill="none" stroke={trim} strokeWidth="1.7" strokeLinecap="round" />
        <path d={ARM_R} fill="none" stroke={trim} strokeWidth="1.7" strokeLinecap="round" />
        {club && n >= 22 && <text x={20} y={big ? 15.5 : 17.2} textAnchor="middle" fontSize={big ? 3.4 : 4.2} fontWeight="800" fill={ink} fontFamily="var(--font), system-ui, sans-serif" style={{ paintOrder: 'stroke' }} stroke={ink === '#fff' ? 'rgb(0 0 0 / .35)' : 'rgb(255 255 255 / .5)'} strokeWidth=".5">{club}</text>}
        {no != null && n >= 30 && <text x="20" y="30" textAnchor="middle" fontSize={no >= 10 ? 9 : 10} fontWeight="900" fill={ink} fontFamily="var(--font), system-ui, sans-serif" style={{ paintOrder: 'stroke' }} stroke={ink === '#fff' ? 'rgb(0 0 0 / .45)' : 'rgb(255 255 255 / .6)'} strokeWidth=".8">{no}</text>}
      </svg>
      {holo && <i className="ptr-foil holo-anim" style={{ borderRadius: radius, background: holo.sweep, backgroundSize: '280% 280%' }} />}
      {ring && <i className="gsy-ring" style={{ borderRadius: radius, boxShadow: `inset 0 0 0 ${n >= 60 ? 2.5 : 1.5}px #c09a4b, inset 0 0 0 ${n >= 60 ? 4 : 2.5}px rgb(255 255 255 / .55)` }} />}
    </span>
  );
}
