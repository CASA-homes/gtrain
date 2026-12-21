// Faceless player portrait: the club's guernsey behind a shadow profile, in place of a headshot. No player's likeness,
// and every player (rookies with no headshot included) gets the same finished look. Round for list chips, square for
// the player page; the holo version adds a foil frame and sweep (Premium, the club's top scorer last round).
import { GUERNSEY } from '@/lib/guernseys';
import { guernseyBody } from '@/lib/guernsey-svg';
import type { Foil } from '@/lib/holo';

const SIL = 'M100 18c24 0 40 19 40 44 0 18-7 33-18 42l-2 10c0 6 6 10 14 13l34 14c16 7 26 21 28 38l4 31H6l4-31c2-17 12-31 28-38l34-14c8-3 14-7 14-13l-2-10c-11-9-18-24-18-42 0-25 16-44 34-44z';

export function Portrait({ club, size = 36, shape = 'round', ring = true, holo, label, no }: {
  /** AFL shirt number, shown in white on his chest */ no?: number | null;
  club: string | null | undefined; size?: number | string; shape?: 'round' | 'square'; ring?: boolean; holo?: Foil | null; label?: string;
}) {
  const g = club ? GUERNSEY[club] : undefined;
  const neck = g ? (g.p === 'yoke' || g.p === 'split' || g.p === 'diag' ? (g.a === '#ffffff' ? g.b : g.a) : g.a) : '#c9cfc7';
  const n = typeof size === 'number' ? size : 36;
  const radius = shape === 'round' ? '50%' : `${Math.round(n * 0.14)}px`;
  const frame = holo ? holo.frame : ring && g ? `linear-gradient(135deg, ${g.a}, ${g.b === '#ffffff' ? '#c9cfc7' : g.b})` : 'transparent';
  const pad = holo ? Math.max(2, n * 0.04) : ring ? Math.max(1.5, n * 0.05) : 0;
  return (
    <span className={`ptr${holo ? ' ptr-holo' : ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, borderRadius: radius, padding: pad, background: frame, display: 'inline-block', flex: 'none', position: 'relative', boxSizing: 'border-box' }}>
      <svg viewBox="0 0 40 40" width="100%" height="100%" style={{ display: 'block', borderRadius: radius }} preserveAspectRatio="xMidYMid slice">
        {g ? guernseyBody(g) : <rect width="40" height="40" fill="#d9ddd6" />}
        {g && <path d="M13 0 L20 9 L27 0Z" fill={neck} />}
        <svg x="3" y="5" width="34" height="35" viewBox="0 0 200 210" preserveAspectRatio="xMidYMax meet"><path d={SIL} fill="#0b1210" fillOpacity=".94" stroke="#ffffff" strokeOpacity=".55" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" /></svg>
        {no != null && n >= 22 && <text x="20" y="34.5" textAnchor="middle" fontSize={no >= 10 ? 8.5 : 9.5} fontWeight="900" fill="#fff" fontFamily="var(--font), system-ui, sans-serif">{no}</text>}
      </svg>
      {holo && <i className="ptr-foil holo-anim" style={{ borderRadius: radius, background: holo.sweep, backgroundSize: '280% 280%' }} />}
    </span>
  );
}
