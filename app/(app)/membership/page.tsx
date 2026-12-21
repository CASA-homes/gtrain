// Membership: the league's plan (Standard or Premium, paid once by the commish for every coach) and the coach's own
// add-ons (Crystal Ball). Nothing is charged in 2027.
import Link from 'next/link';
import { getMe } from '@/lib/data';
import { getPlan, PREMIUM_FEATURES, PRO_PER_COACH, STANDARD_FEATURES } from '@/lib/plan';
import { hasAddon } from '@/lib/crystal-access';
import { isLegacyLeague } from '@/lib/league-scope';
import { turnOnCrystal } from '@/app/(app)/draft/crystal-ball/actions';
import './membership.css';

export const metadata = { title: 'Membership' };

export default async function MembershipPage() {
  const [me, plan, crystal, legacy] = await Promise.all([getMe(), getPlan(), hasAddon('crystal_ball'), isLegacyLeague()]);
  const premium = plan.isPro;
  return (
    <div className="wrap ms-wrap">
      <header>
        <h1 className="ms-h">Membership</h1>
        <p className="muted" style={{ margin: '6px 0 0' }}>Your league’s plan covers every coach. Add-ons are just for you.</p>
      </header>

      <div className="ms-plans">
        <section className={`ms-plan ${premium ? '' : 'on'}`} aria-labelledby="ms-std">
          <span className={`ms-tag ${premium ? '' : 'cur'}`}>{premium ? 'League plan' : 'Your league'}</span>
          <h2 id="ms-std">Standard</h2>
          <div className="ms-price">Free <small>always</small></div>
          <ul>{STANDARD_FEATURES.map((f) => <li key={f}>{f}</li>)}</ul>
        </section>
        <section className={`ms-plan ${premium ? 'on' : ''}`} aria-labelledby="ms-prem">
          <span className={`ms-tag ${premium ? 'cur' : ''}`}>{premium ? `Your league${plan.founding ? ' · founding' : ''}` : 'League plan'}</span>
          <h2 id="ms-prem">Premium</h2>
          <div className="ms-price">{plan.founding ? 'Free in 2027' : `$${PRO_PER_COACH}`} <small>{plan.founding ? `then $${PRO_PER_COACH} a coach a season` : 'a coach a season'}</small></div>
          <ul><li>Everything in Standard</li>{PREMIUM_FEATURES.map((f) => <li key={f}>{f}</li>)}</ul>
          {premium
            ? <span className="ms-btn">Your league has Premium</span>
            : me?.is_commish
              ? <a className="ms-btn" href="mailto:hello@keeperhq.au?subject=Premium%20for%20my%20league">Go Premium</a>
              : <span className="ms-btn alt">Ask your commish to go Premium</span>}
        </section>
      </div>
      <p className="muted ms-note">The commish pays for the league plan once, for everyone. {plan.founding ? 'Payments open before the 2028 draft; we’ll email the commish a month ahead.' : ''}</p>

      <h2 className="ms-sub">Add-ons, for you only</h2>
      <section className="ms-addon" aria-labelledby="ms-cb">
        <div className="ms-orb" aria-hidden="true" />
        <div>
          <h3 id="ms-cb">Crystal Ball</h3>
          <p>Projected draft boards, prospect rankings and where each pick is likely to land. Just for your account, on any league plan. Your league mates don’t see that you have it.</p>
          {!legacy && <p className="ms-soon">Crystal Ball is built on G-Train’s draft for now. It comes to every league before the 2028 draft.</p>}
        </div>
        <div className="ms-addon-cta">
          {crystal ? <>
            <b>On · free in 2027</b>
            {legacy && <Link className="ms-btn plum" href="/draft/crystal-ball">Open Crystal Ball</Link>}
          </> : <form action={turnOnCrystal}>
            <input type="hidden" name="back" value="/membership" />
            <div className="ms-price" style={{ fontSize: 17 }}>Free in 2027</div>
            <button className="ms-btn plum" type="submit" disabled={!me || !!me.is_guest}>Turn on Crystal Ball</button>
          </form>}
        </div>
      </section>
    </div>
  );
}
