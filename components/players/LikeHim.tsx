import Link from 'next/link';
import { ClubDot } from '@/components/bits';
import type { Similar } from '@/lib/similar';

/** Players like him: same line, closest stats, with the cheaper alternative called out. */
export function LikeHim({ rows, pick, name, avg, value }: { rows: Similar[]; pick: Similar | null; name: string; avg: number | null; value: number | null }) {
  return (
    <section className="pc-card">
      <h3><span>Players like him</span><small>same role, similar stats</small></h3>
      <div className="lk">
        {rows.map((r) => (
          <Link key={r.id} href={`/players/${r.id}`}>
            <ClubDot code={r.club} size={26} />
            <span><b>{r.name}</b><small>{r.owner ?? 'Free agent'}</small></span>
            <span>{r.avg.toFixed(1)}</span><em>${r.value}k</em>
          </Link>
        ))}
      </div>
      <p className="pc-note">{avg != null && value != null && <>{name} averaged {avg.toFixed(1)} and is worth ${value}k. </>}{pick && value != null && <><b>{pick.name}</b> is ${value - pick.value}k cheaper for similar output.</>}</p>
    </section>
  );
}
