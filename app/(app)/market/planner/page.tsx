import { redirect } from 'next/navigation';

// The planner lives inside the trade desk now.
export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ team?: string; get?: string }> }) {
  const sp = await searchParams;
  const q = new URLSearchParams({ view: 'planner', ...(sp.team ? { team: sp.team } : {}), ...(sp.get ? { get: sp.get } : {}) });
  redirect(`/market/desk?${q}`);
}
