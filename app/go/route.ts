// Links in notifications: switch to the league the notification is about, then open the page. ?l=league id &to=/path
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { LEAGUE_COOKIE } from '@/lib/league';

export async function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get('l') ?? '';
  const to = req.nextUrl.searchParams.get('to') ?? '/';
  const safe = /^\/(?![/\\])/.test(to) ? to : '/';
  const res = NextResponse.redirect(new URL(safe, req.nextUrl.origin));
  if (/^[0-9]{1,9}$/.test(l)) {
    const { data } = await (await createClient()).rpc('my_leagues');
    if (((data ?? []) as { id: number }[]).some((x) => x.id === Number(l))) res.cookies.set(LEAGUE_COOKIE, l, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  }
  return res;
}
