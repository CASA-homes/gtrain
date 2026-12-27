'use client';
// Old links and notifications point at /league/settings#coaches or #plan. Send them to that group.
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function HashGroup() {
  const router = useRouter();
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (h === 'coaches' || h === 'plan') router.replace(`/league/settings?g=${h}`);
  }, [router]);
  return null;
}
