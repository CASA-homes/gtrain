import { DemoLaunch } from './DemoLaunch';

export const metadata = { title: 'Try the demo league', description: 'Coach a club in a Keeper HQ league two seasons in. No sign-up.' };
export const dynamic = 'force-dynamic';

// Public (under /auth): signs the visitor in anonymously, builds their private demo league, and drops them in.
export default function DemoPage() {
  return <DemoLaunch />;
}
