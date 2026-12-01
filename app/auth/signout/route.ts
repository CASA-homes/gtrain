import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // From the demo league: straight to sign-up so they can start a league of their own.
  const next = new URL(request.url).searchParams.get('next') === 'start' ? '/?start=1' : '/';
  return NextResponse.redirect(new URL(next, request.url), { status: 303 });
}
