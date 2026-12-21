// The club guernsey patterns as SVG, drawn in a 40×40 box. Shared by the guernsey circles and the faceless portraits.
import type { GSpec } from '@/lib/guernseys';

export function guernseyBody(g: GSpec) {
  const { a, b, c } = g;
  switch (g.p) {
    case 'hoops': return <><rect width="40" height="40" fill={a} />{[5, 17, 29].map((y) => <rect key={y} y={y} width="40" height="6" fill={b} />)}</>;
    case 'hoops3': return <><rect width="40" height="40" fill={a} /><rect y="15" width="40" height="12" fill={c} /><rect y="17.5" width="40" height="7" fill={b} /></>;
    case 'stripes': return <><rect width="40" height="40" fill={a} />{[4, 14, 24, 34].map((x) => <rect key={x} x={x} width="5" height="40" fill={b} />)}</>;
    case 'sash': return <><rect width="40" height="40" fill={a} /><path d="M-4 30 L30 -4 L42 -4 L42 4 L4 42 L-4 42Z" fill={b} /></>;
    case 'yoke': return <><rect width="40" height="40" fill={a} />{c && <path d="M0 0 H40 V17 L20 29 L0 17Z" fill={c} />}<path d="M0 0 H40 V14 L20 26 L0 14Z" fill={b} /></>;
    case 'chevron': return <><rect width="40" height="40" fill={a} /><path d="M0 18 L20 30 L40 18 V25 L20 37 L0 25Z" fill={b} /></>;
    case 'split': return <><rect width="40" height="40" fill={b} /><rect width="40" height="21" fill={a} />{c && <rect y="19" width="40" height="4" fill={c} />}</>;
    case 'diag': return <><rect width="40" height="40" fill={b} /><path d="M0 0 H40 L0 40Z" fill={a} /></>;
    case 'panels': return <><rect width="40" height="40" fill={b} /><rect width="14" height="40" fill={a} /><rect x="26" width="14" height="40" fill={c} /></>;
    case 'band': return <><rect width="40" height="40" fill={a} /><rect y="16" width="40" height="12" fill={c} /><rect y="19" width="40" height="6" fill={b} /></>;
    default: return <rect width="40" height="40" fill={a} />;
  }
}
