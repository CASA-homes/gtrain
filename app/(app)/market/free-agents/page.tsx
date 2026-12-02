import { redirect } from 'next/navigation';

// Free agents are a tab of the player market now.
export default function FreeAgentsPage() {
  redirect('/market?tab=free-agents');
}
