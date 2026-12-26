import { useState } from 'react'
import { Bell, ShieldCheck, CheckCircle2, Circle, LockKeyhole, Users } from 'lucide-react'
import type { BetaAction, BetaTeam } from '@/domain/beta'
import type { BetaSnapshot } from '@/domain/beta-store'
import { plans } from '@/domain/billing'
import { Ask, date, dollars } from '../shared'
type Props = {
  team: BetaTeam
  state: BetaSnapshot
  as?: string
  changeRole: (as?: string) => void
  save: (a: BetaAction) => void
}
function Inbox({ team: t, save }: Props) {
  const unread = t.messages.filter((x) => !x.read).length
  return (
    <section className="bt-card">
      <div className="line">
        <h2>Team notices</h2>
        <span className="bt-kicker">
          <Bell size={17} />
          {unread} unread
        </span>
      </div>
      {t.messages.map((n) => (
        <div key={n.title} className="bt-item">
          {n.read ? (
            <CheckCircle2 size={18} aria-label="Read" />
          ) : (
            <Circle size={16} fill="currentColor" aria-label="Unread" />
          )}
          <div>
            <b>{n.title}</b>
            <small>{n.text}</small>
          </div>
        </div>
      ))}
      {!!unread && !t.paused && (
        <button className="link" onClick={() => save({ type: 'readNotices' })}>
          Mark notices as read
        </button>
      )}
    </section>
  )
}
function Seats({ team: t, state, changeRole, save }: Props) {
  const [copy, set] = useState('Copy team link')
  if (!t.owner) return null
  const demo = state.mode === 'sample'
  const link =
    (t.controlled ? '/welcome?org=' : '/beta?mode=personal&org=') + encodeURIComponent(t.id)
  return (
    <section className="bt-card">
      <div className="line">
        <h2>Named seats</h2>
        <Users size={21} className="gold" />
      </div>
      {!t.owner.members.length && <p>Invite new members in Organizations.</p>}
      {t.owner.members.map((m) => {
        const expired = !m.joined && m.expires <= state.at
        return (
          <div className="bt-person" key={m.id}>
            <div>
              <b>{m.role === 'reader' ? 'Reader' : 'Reviewer'}</b> ·{' '}
              {m.joined ? 'Joined' : expired ? 'Expired' : m.held ? 'Held' : 'Invited'}
              <small>{m.email}</small>
              <small>
                {m.joined
                  ? 'Joined ' + date(m.joined)
                  : 'Invitation ' + (expired ? 'expired ' : 'expires ') + date(m.expires)}{' '}
                UTC
              </small>
            </div>
            <div className="actions">
              {demo && !expired && !m.held && (
                <button className="link" onClick={() => changeRole(m.id)}>
                  View as {m.role}
                </button>
              )}
              <Ask
                label={m.joined ? 'Remove member' : 'Cancel invitation'}
                button="Confirm removal"
                run={() => save({ type: 'removeSeat', member: m.id, confirm: true })}
              />
            </div>
          </div>
        )
      })}
      {!demo && (
        <>
          <p>Only invited accounts with site access can join. This link contains no credentials.</p>
          <input
            readOnly
            aria-label="Team link"
            value={location.origin + link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + link)
                set('Team link copied')
              } catch {
                set('Select the link above to copy it')
              }
            }}
          >
            {copy}
          </button>
        </>
      )}
      <a className="link" href={'/partners?mode=' + state.mode + '&org=' + t.id + '&tab=members'}>
        Manage members
      </a>
    </section>
  )
}
function OwnerSteps({ team: t, state, save, changeRole }: Props) {
  const own = t.owner!
  const passed = own.checks.filter((c) => c.ok).length
  const base = '?mode=' + state.mode + '&org=' + t.id
  const next = own.checks.find((c) => !c.ok)
  const invite =
    state.mode === 'sample' &&
    own.members.find(
      (m) =>
        !m.joined &&
        !m.held &&
        m.expires > state.at &&
        !own.members.some((x) => x.joined && x.role === m.role),
    )
  return (
    <section className="bt-card">
      <div className="line">
        <h2>Access checks</h2>
        <b>
          {passed} of {own.checks.length} passed
        </b>
      </div>
      <progress max={own.checks.length} value={passed} aria-label="Beta checks passed" />
      {own.checks.map((c) => (
        <div key={c.name} className="bt-check" data-ok={c.ok}>
          {c.ok ? (
            <CheckCircle2 aria-label="Passed" size={19} />
          ) : (
            <Circle aria-label="Pending" size={18} />
          )}
          <div>
            <b>{c.name}</b>
            {!c.ok && <small>{c.detail}</small>}
          </div>
        </div>
      ))}
      <div className="bt-next">
        {t.paused ? (
          <a className="link" href={'/partners' + base}>
            Restore team access in Organizations
          </a>
        ) : t.controlled &&
          !invite &&
          own.members.some(
            (m) =>
              m.held &&
              m.expires > state.at &&
              !own.members.some((x) => x.joined && x.role === m.role),
          ) ? (
          <a className="btn" href={'/rollout' + base}>
            Release held invitations
          </a>
        ) : invite ? (
          <button className="btn" onClick={() => changeRole(invite.id)}>
            Open {invite.role} invitation
          </button>
        ) : own.canPrepare ? (
          <>
            <p>
              Simulate reviewer qualification, approval and a 60-day license for the fictional
              carton case.
            </p>
            <button
              className="btn"
              onClick={() => save({ type: 'prepareBetaLicense', confirm: true })}
            >
              Simulate case approval
            </button>
          </>
        ) : own.canFund && own.checks.slice(0, 4).every((c) => c.ok) ? (
          <button className="btn" onClick={() => save({ type: 'fundBeta', confirm: true })}>
            Simulate test payment
          </button>
        ) : next ? (
          <p>
            {next.name === 'Named reader' || next.name === 'Independent reviewer'
              ? state.mode === 'sample'
                ? 'Replace the missing or expired invitation in Manage members.'
                : 'Each invited person must sign in and accept their role.'
              : next.detail}
          </p>
        ) : !own.enabled ? (
          <>
            <p>
              All checks passed. Enable matching for the agreed scope while funding and licenses
              remain valid.
            </p>
            <button
              className="btn"
              onClick={() => save({ type: 'setBeta', enabled: true, confirm: true })}
            >
              Enable matching
            </button>
          </>
        ) : (
          <p>The team can compare closed tickets. Each new match is checked again.</p>
        )}
        {own.enabled && (
          <Ask
            label="Suspend matching"
            button="Confirm suspension"
            run={() => save({ type: 'setBeta', enabled: false, confirm: true })}
          />
        )}
      </div>
      <div className="actions">
        <a className="link" href={'/partners' + base}>
          Case licenses
        </a>
        <a className="link" href={'/launch' + base}>
          Launch checks
        </a>
        <a className="link" href={'/revenue' + base}>
          Revenue
        </a>
      </div>
    </section>
  )
}
function Funding({ team: t, state, save }: Props) {
  const b = t.package,
    provider = t.owner?.provider
  const base = '?mode=' + state.mode + '&org=' + t.id
  if (!b && !provider) return null
  return (
    <section className="bt-card">
      <h2>{t.commercial ? 'Commercial plan' : 'Test billing'}</h2>
      {t.commerce && (
        <a
          className="link"
          href={
            state.mode === 'sample' && !t.commercial ? '/commerce?mode=sample' : '/commerce' + base
          }
        >
          Open payments
        </a>
      )}
      {b ? (
        <>
          <div className="bt-price">
            {plans[b.plan].label} · {dollars(plans[b.plan].cents)}
          </div>
          <p>
            {b.status} · {b.plan === 'team' ? (b.stop ? 'Renewal stopped' : 'Monthly') : 'One time'}
          </p>
          <small>
            {b.until
              ? b.remaining + ' of ' + b.uses + ' uses left · Term ends ' + date(b.until) + ' UTC'
              : b.uses + ' uses after payment'}
          </small>
        </>
      ) : (
        <p>No current invoice.</p>
      )}
      {t.customerPayment && (t.customerPayment.open || b?.status === 'Check failed') && (
        <div className="bt-next">
          {t.customerPayment.open && !state.checkout && (
            <button className="btn" onClick={() => save({ type: 'checkoutBeta', confirm: true })}>
              {t.customerPayment.started ? 'Reopen test checkout' : 'Prepare test checkout'}
            </button>
          )}
          {state.checkout && (
            <a href={state.checkout} className="btn" rel="noreferrer">
              Continue to Stripe test checkout
            </a>
          )}
          {t.customerPayment.started &&
            (t.customerPayment.open || b?.status === 'Check failed') && (
              <>
                <small>
                  After checkout, verify the payment here. Only a confirmed test payment counts.
                </small>
                <button className="link" onClick={() => save({ type: 'syncBeta' })}>
                  Verify test payment
                </button>
              </>
            )}
        </div>
      )}
      {t.owner?.licenseEnd && <small>Case coverage through {date(t.owner.licenseEnd)} UTC</small>}
      {!t.commercial && provider && state.mode === 'personal' && (
        <>
          <div className="bt-item">
            <ShieldCheck size={20} />
            <div>
              <b>Sandbox configuration</b>
              <small>Owner checkout · {provider.configured ? 'Configured' : 'Missing'}</small>
              <small>
                Owner transfer destination · {provider.destination ? 'Configured' : 'Missing'}
              </small>
              <small>Scheduled checks · {provider.scheduled ? 'Configured' : 'Off'}</small>
            </div>
          </div>
          <small>
            Configuration alone cannot verify settlement. Use Launch for provider checks.
          </small>
        </>
      )}
      {t.owner && !t.commercial && (
        <a className="link" href={'/revenue' + base}>
          Manage test invoices
        </a>
      )}
      {t.renewal && (
        <a
          className="link"
          href={'/renewals' + base + (!t.owner && state.mode === 'sample' ? '&as=buyer' : '')}
        >
          Review renewal
        </a>
      )}
    </section>
  )
}
function Invitation({ team: t, state, as, save }: Props) {
  const route =
    '/partners?mode=' + state.mode + '&org=' + t.id + (as ? '&as=' + encodeURIComponent(as) : '')
  return (
    <section className="bt-card">
      <div className="bt-kicker">{t.role} access</div>
      {t.paused ? (
        <>
          <h2>Team paused</h2>
          <p>Contact the owner to resume.</p>
        </>
      ) : t.pending ? (
        <>
          <h2>Review your invitation</h2>
          <p>
            {t.role === 'reader'
              ? 'Compare closed incidents with approved cases.'
              : 'Review case evidence independently and grade completed answers.'}{' '}
            The owner can see your account email, submissions and activity.
          </p>
          <small>Invitation expires {date(t.expires!)} UTC. Only join a team you recognize.</small>
          <form
            className="bt-form"
            onSubmit={(e) => {
              e.preventDefault()
              save({ type: 'acceptBeta', confirm: true })
            }}
          >
            <label className="check">
              <input type="checkbox" required />I accept this role and will use only authorized,
              redacted records from closed incidents.
            </label>
            <button type="submit" className="btn">
              Accept {t.role} invitation
            </button>
          </form>
        </>
      ) : (
        <>
          <h2>
            {t.role === 'reviewer'
              ? 'Independent review'
              : t.allowed
                ? 'Ready to compare'
                : 'Membership confirmed'}
          </h2>
          <p>
            {t.role === 'reviewer'
              ? 'Open Organizations to review assigned evidence and grade answers.'
              : t.allowed
                ? 'Use your own first answer before viewing a clue.'
                : 'The owner must finish setup before new matches are available.'}
          </p>
          <a className="btn" href={route}>
            {t.role === 'reviewer' ? 'Open reviewer desk' : 'Open reader desk'}
          </a>
        </>
      )}
    </section>
  )
}
export function Workspace(props: Props) {
  const { team: t, state, changeRole } = props
  return (
    <div className="bt-work">
      <section className="bt-hero">
        <div>
          <div className="bt-kicker">
            {t.role} · {t.scope}
          </div>
          <h2>{t.name}</h2>
          {t.controlled && t.owner && (
            <a className="link" href={'/rollout?mode=' + state.mode + '&org=' + t.id}>
              Customer rollout
            </a>
          )}
        </div>
        <div>
          <strong>
            {t.allowed ? <ShieldCheck /> : <LockKeyhole />}
            {t.paused
              ? 'Team paused'
              : t.pending
                ? 'Invitation pending'
                : t.allowed
                  ? 'Matching open'
                  : 'Matching locked'}
          </strong>
          {state.mode === 'sample' && !t.owner && (
            <button className="link" onClick={() => changeRole()}>
              Return to beta owner
            </button>
          )}
        </div>
      </section>
      <div className="bt-columns">
        <div className="bt-stack">
          {t.owner ? <OwnerSteps {...props} /> : <Invitation {...props} />}
          {t.owner && <Seats {...props} />}
        </div>
        <div className="bt-stack">
          <Inbox {...props} />
          <Funding {...props} />
        </div>
      </div>
    </div>
  )
}
