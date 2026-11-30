'use client';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/** A dropdown that goes straight to a new URL when you pick an option (Players page: season, show, position). */
export function QuickSelect({ label, value, options }: { label: string; value: string; options: [value: string, label: string, href: string][] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className={`pf-qs${pending ? ' busy' : ''}`}>
      <span>{label}</span>
      <select value={value} aria-label={label} onChange={(e) => { const o = options.find((x) => x[0] === e.target.value); if (o) start(() => router.push(o[2], { scroll: false })); }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
