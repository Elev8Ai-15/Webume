'use client'
import { useState } from 'react'
import { Check, ArrowRight, CalendarDays, BadgeCheck } from 'lucide-react'
import { plans, type Plan } from '@/domain/billing'
import type { RenewalCommand, RenewalTeam } from '@/domain/renewals'
import { Ask, currency, date } from '../shared'

type Props = {
  team: RenewalTeam
  sample: boolean
  sandbox: boolean
  base: string
  send: (cmd: RenewalCommand) => void
  changeRole: () => void
}
type Offer = NonNullable<RenewalTeam['offer']>
const stamp = (at: number) => date(at) + ' · ' + new Date(at).toISOString().slice(11, 16) + ' UTC'
const describe = (plan: Plan, cents: number) =>
  currency(cents) + (plan === 'pilot' ? ' once for 30 days' : ' each month until stopped')

function ProposalForm({ team, send }: Props) {
  const owner = team.ownerData!
  const [plan, set] = useState<Plan>('pilot')
  const [reader, choose] = useState(owner.members.length === 1 ? owner.members[0].id : '')
  return (
    <form
      className="stack rn-card panel"
      onSubmit={(e) => {
        e.preventDefault()
        send({ type: 'propose', plan, reader, confirm: true })
      }}
    >
      <div>
        <div className="eyebrow">Owner · Step 1</div>
        <h2>Propose the next term</h2>
      </div>
      <label>
        Customer account
        <select required value={reader} onChange={(e) => choose(e.target.value)}>
          <option value="" disabled>
            Select a joined reader
          </option>
          {owner.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.email}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="rn-choices">
        <legend>Choose a package</legend>
        {(['pilot', 'team'] as const).map((key) => {
          const p = plans[key]
          return (
            <label className="rn-option" key={key} data-picked={plan === key}>
              <span className="line">
                <b>{p.label}</b>
                <input
                  type="radio"
                  name="plan"
                  value={key}
                  checked={plan === key}
                  onChange={() => set(key)}
                />
              </span>
              <strong>
                {currency(p.cents)} <small>{p.recurring ? 'monthly' : 'once'}</small>
              </strong>
              <span>
                {p.uses} matches · {p.recurring ? 'per month' : '30 days'}
              </span>
              <small>{p.recurring ? 'Renews until stopped.' : 'Ends automatically.'}</small>
            </label>
          )
        })}
      </fieldset>
      <small>
        Available in Webume for 14 days. The customer can approve early and open the invoice once
        the current Pilot ends or runs out of matches. No email will be sent.
      </small>
      <label key={plan + reader} className="check">
        <input type="checkbox" required />I authorize this customer to review {plans[plan].label} at{' '}
        {describe(plan, plans[plan].cents)} in test mode.
      </label>
      <div className="actions">
        <button className="btn">
          Save proposal <ArrowRight size={17} />
        </button>
      </div>
    </form>
  )
}

function Progress({ offer: p }: { offer: Offer }) {
  const completed = p.ready ? 5 : p.paid ? 4 : p.invoice ? 3 : p.accepted ? 2 : 1
  return (
    <ol className="rn-progress" aria-label="Renewal progress">
      {['Proposal', 'Approval', 'Invoice', 'Payment', 'Access'].map((label, i) => (
        <li
          key={label}
          data-done={i < completed}
          aria-current={i === completed ? 'step' : undefined}
        >
          <span>{i < completed ? <Check size={14} /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  )
}

function Proposal(props: Props) {
  const { team: t, sample, sandbox, send, base } = props
  const p = t.offer!,
    b = p.invoice
  const respond = (type: Exclude<RenewalCommand['type'], 'demo' | 'propose'>) =>
    send({ type, id: p.id, confirm: true })
  const next = () => {
    if (p.closed) return 'This proposal has closed. No further action is required.'
    if (t.paused) return 'The organization is paused. Restore access in Organizations.'
    if (p.priorNeedsCheck)
      return t.owner
        ? 'Check the previous Pilot payment in Revenue before the customer continues checkout.'
        : 'Ask the owner to verify the previous Pilot payment before continuing checkout.'
    if (p.state === 'On hold')
      return 'Review the account, billing checks and customer assignment with the owner before proceeding.'
    if (p.ready)
      return 'The new term is funded and a license is active. Your team can compare tickets.'
    if (p.paid && p.state === 'Finished') return 'This term has ended or used its allowance.'
    if (b?.stale) return 'A new payment check is due before the team can use this term.'
    if (p.paid)
      return 'Payment is recorded. Check the current term, license and billing status before using it.'
    if (!p.accepted)
      return t.owner
        ? 'Waiting for the assigned customer to approve or decline.'
        : 'Review the price and allowance. Approval saves your choice and leaves payment for a separate step.'
    if (p.waitingForTerm)
      return 'The current Pilot still has matches. Return after it ends or the allowance runs out.'
    if (!t.licenseEnd)
      return 'An active license is required before invoicing and checkout. The owner can arrange one in Organizations.'
    if (b?.started)
      return 'Refresh payment after returning from checkout. A return link alone cannot confirm a payment.'
    if (t.owner)
      return b
        ? 'The customer can now pay the test invoice.'
        : 'The customer can now create the next invoice.'
    if (!b) return 'Create the invoice to review the test payment. This step makes no charge.'
    return p.canPay
      ? 'Review the payment below. A verified payment starts your new term.'
      : 'Check the current billing status with the owner.'
  }
  return (
    <section className="panel rn-card stack">
      <div className="line">
        <div className="eyebrow">{t.owner ? 'Owner copy' : 'Your proposal'}</div>
        <span className="rn-status" data-active={p.ready}>
          {p.state}
        </span>
      </div>
      <div className="rn-terms">
        <div>
          <h2>{plans[p.plan].label}</h2>
          <p>
            {p.uses} matches {p.plan === 'team' ? 'per month' : 'over 30 days'}
          </p>
        </div>
        <div>
          <strong>{currency(p.cents)}</strong>
          <small>USD · {p.plan === 'team' ? 'monthly' : 'one time'}</small>
        </div>
      </div>
      {!p.closed && <Progress offer={p} />}
      {p.recipient && <small>Assigned to {p.recipient}</small>}
      {!p.closed && !b && <small>Open the invoice by {stamp(p.expires)}.</small>}
      {p.accepted && <small>Approved {stamp(p.accepted)}</small>}
      {b && (
        <div className="rn-bill stack">
          <div className="line">
            <b>Test invoice · {b.number}</b>
            <span>{b.state}</span>
          </div>
          {b.paid && (
            <small>
              Payment recorded {date(b.paid)} UTC
              {b.until ? ' · Term ends ' + date(b.until) + ' UTC' : ''}
            </small>
          )}
          {p.paid && (
            <b>
              {b.remaining} of {p.uses} matches left
            </b>
          )}
          {p.paid && p.plan === 'team' && (
            <small>
              {b.stop
                ? 'Monthly renewal stopped.'
                : sample
                  ? 'Monthly renewal enabled. Sample renewals are manual.'
                  : 'Renews monthly until stopped.'}
            </small>
          )}
        </div>
      )}
      <p className="rn-next">{next()}</p>
      {p.canAccept && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            respond('accept')
          }}
        >
          <label className="check">
            <input type="checkbox" required />I approve {plans[p.plan].label} at{' '}
            {describe(p.plan, p.cents)} in test mode. Unused matches expire and case licenses have
            separate limits.
          </label>
          <div className="actions">
            <button className="btn">Approve proposal</button>
          </div>
        </form>
      )}
      {p.canInvoice && (
        <div className="actions">
          <button className="btn" onClick={() => respond('invoice')}>
            Create test invoice
          </button>
        </div>
      )}
      {p.canPay &&
        (sample || sandbox ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              respond('checkout')
            }}
          >
            <label className="check">
              <input type="checkbox" required />I confirm the test payment of{' '}
              {describe(p.plan, p.cents)}. No real money will move.
            </label>
            <div className="actions">
              <button className="btn">
                {sample
                  ? 'Simulate renewal payment'
                  : b?.started
                    ? 'Resume Stripe test checkout'
                    : 'Open Stripe test checkout'}
              </button>
            </div>
          </form>
        ) : (
          <p>Stripe test checkout is disconnected. The invoice is saved.</p>
        ))}
      <div className="actions">
        {p.canRefresh && sandbox && (
          <button className="btn ghost" onClick={() => respond('refresh')}>
            Refresh test payment
          </button>
        )}
        {p.ready && (
          <a
            className="btn"
            href={
              '/partners' +
              base +
              (!t.owner && sample ? '&as=' + encodeURIComponent(t.sampleReader!) : '')
            }
          >
            {t.owner ? 'Open organization' : 'Continue to reader desk'} <ArrowRight size={17} />
          </a>
        )}
        {p.canStop && (sample || sandbox) && (
          <Ask label="Stop monthly renewal" button="Confirm stop" run={() => respond('stop')} />
        )}
        {p.canCancel && (
          <Ask
            label={
              t.owner ? 'Withdraw proposal' : p.accepted ? 'Cancel renewal' : 'Decline proposal'
            }
            button={
              t.owner
                ? 'Confirm withdrawal'
                : p.accepted
                  ? 'Confirm cancellation'
                  : 'Confirm decline'
            }
            run={() => respond(t.owner ? 'withdraw' : 'decline')}
          />
        )}
      </div>
    </section>
  )
}

function Ledger({ team: t, base, sample }: Props) {
  const d = t.ownerData
  return (
    <aside className="stack">
      {d && (
        <section className="panel rn-card stack">
          <div className="line">
            <h3>Account review</h3>
            <BadgeCheck size={21} />
          </div>
          {d.current && (
            <>
              <div>
                <b>
                  {d.current.plan} · {d.current.status}
                </b>
                <small className="rn-block">
                  {d.current.number}
                  {t.termEnd ? ' · Ends ' + date(t.termEnd) + ' UTC' : ''}
                </small>
              </div>
              <div className="rn-facts">
                <div>
                  <strong>{d.paidTerms}</strong>
                  <small>Paid terms</small>
                </div>
                <div>
                  <strong>
                    {d.confirmed} of {d.graded}
                  </strong>
                  <small>Confirmed reviews</small>
                </div>
              </div>
              {d.intent && <small>Latest follow-up · {d.intent}</small>}
            </>
          )}
          <div className="actions">
            <a className="link" href={'/retention' + base}>
              Retention desk
            </a>
            <a className="link" href={'/revenue' + base}>
              Billing details
            </a>
          </div>
        </section>
      )}
      <section className="panel rn-card stack">
        <div className="line">
          <h3>Case access</h3>
          <CalendarDays size={20} />
        </div>
        <p>
          {t.licenseEnd
            ? 'Current license coverage ends ' + date(t.licenseEnd) + ' UTC.'
            : 'No current license covers this process.'}
        </p>
        <small>
          Each license has its own use limit and expiry. Buying a package never extends a license.
        </small>
        <a
          className="link"
          href={
            '/partners' +
            base +
            (!t.owner && sample ? '&as=' + encodeURIComponent(t.sampleReader!) : '')
          }
        >
          {t.owner ? 'Manage licenses' : 'Reader desk'}
        </a>
      </section>
      {d && d.history.length > 0 && (
        <details className="rn-history panel">
          <summary>Proposal history ({d.history.length})</summary>
          {d.history.map((r) => (
            <div className="line" key={r.id}>
              <span>
                {r.plan} · {r.result}
                <small className="rn-block">{date(r.at)} UTC</small>
              </span>
              <small>{r.reference}</small>
            </div>
          ))}
        </details>
      )}
    </aside>
  )
}

export function Workspace(props: Props) {
  const { team: t, changeRole } = props
  const owner = t.ownerData
  const canOffer = owner && !owner.reason
  return (
    <>
      <section className="rn-summary line">
        <div>
          <div className="eyebrow">
            {t.owner ? 'Owner' : 'Customer'}
            {t.scope ? ' · ' + t.scope : ''}
          </div>
          <h2>{t.name}</h2>
        </div>
        {t.sampleBuyer && (
          <button className="btn ghost" onClick={changeRole}>
            {t.owner ? 'Review as customer' : 'Return to owner'} <ArrowRight size={16} />
          </button>
        )}
      </section>
      <div className="rn-layout">
        <div className="stack">
          {t.offer && <Proposal {...props} />}
          {canOffer && <ProposalForm {...props} />}
          {owner?.reason && (!t.offer || t.offer.closed) && (
            <section className="panel rn-card stack">
              <h2>Before the next offer</h2>
              <p>{owner.reason}</p>
            </section>
          )}
        </div>
        <Ledger {...props} />
      </div>
    </>
  )
}
