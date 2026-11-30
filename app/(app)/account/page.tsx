import { getMe } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { SetPassword } from '@/components/SetPassword';
import { PushToggle } from '@/components/PushToggle';
import { DeleteAccount, GetAppButton, NameForm } from '@/components/account/ProfileForms';
import './profile.css';

export const metadata = { title: 'Profile' };
export const dynamic = 'force-dynamic';

// Profile: your details, password, notifications and the app, your leagues, and deleting your account.
export default async function AccountPage() {
  const me = await getMe();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  const [{ data: mem }, { data: blk }] = await Promise.all([
    uid ? supabase.rpc('my_leagues') : Promise.resolve({ data: [] }),
    uid ? supabase.rpc('my_account_blockers') : Promise.resolve({ data: [] }),
  ]);
  const leagues = (mem ?? []) as { id: number; name: string; is_commish: boolean }[];
  const blockers = ((blk ?? []) as { league: string }[]).map((b) => b.league);
  const { data: nameRow } = uid ? await supabase.from('members').select('display_name').eq('user_id', uid).not('display_name', 'is', null).limit(1).maybeSingle() : { data: null };
  const joined = auth.user?.created_at ? new Date(auth.user.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Perth' }) : null;

  return (
    <div className="wrap pf">
      <div>
        <span className="eyebrow">Account</span>
        <h1 className="pf-h1">Profile</h1>
      </div>

      <section className="card pf-card">
        <h2>Your details</h2>
        <dl className="pf-dl">
          <div><dt>Email</dt><dd>{me?.email ?? auth.user?.email ?? '–'}</dd></div>
          {joined && <div><dt>Joined</dt><dd>{joined}</dd></div>}
        </dl>
        <NameForm initial={(nameRow as { display_name?: string } | null)?.display_name ?? ''} />
      </section>

      <section className="card pf-card">
        <h2>Password</h2>
        <p className="muted pf-p">Set a password to sign in without waiting for an email. Email links keep working too.</p>
        <SetPassword />
      </section>

      <section className="card pf-card">
        <h2>App and notifications</h2>
        <p className="muted pf-p">Put Keeper HQ on your phone’s home screen so it opens like an app, then turn on notifications for release clauses, offers and deadlines.</p>
        <div><GetAppButton /></div>
        <div className="pf-push"><PushToggle /></div>
      </section>

      <section className="card pf-card">
        <h2>Your leagues</h2>
        {leagues.length
          ? <ul className="pf-leagues">{leagues.map((l) => <li key={l.id}><b>{l.name}</b>{l.is_commish && <em>commish</em>}</li>)}</ul>
          : <p className="muted pf-p">You’re not in a league yet.</p>}
      </section>

      <section className="card pf-card pf-danger-card">
        <h2>Delete account</h2>
        <p className="muted pf-p">Removes your Keeper HQ account and personal data. You can also ask us to do it at <a href="mailto:hello@keeperhq.au">hello@keeperhq.au</a>.</p>
        <DeleteAccount blockers={blockers} />
      </section>
    </div>
  );
}
