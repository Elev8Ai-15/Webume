'use client'
import { useState } from 'react'
import { CheckCircle2, Circle, RefreshCw, FileCheck2, Wallet, ChevronDown } from 'lucide-react'
import { plans, type BillingCommand, type Plan, type Report } from '@/domain/billing'
import { ready } from '@/domain/operations'
import type { Statement } from '@/domain/revenue-store'
import { date } from '../shared'
import { dollars } from './details'

type Submit = (cmd: BillingCommand) => void
type Props = {
  report: Report
  demo: boolean
  desk: string
  invoices: () => void
  royalties: () => void
}

function sampleName(reports: Report[]) {
  const used = new Set(reports.map((x) => x.name.trim().toLowerCase()))
  const base = 'Riverside Packaging'
  let name = base
  for (let n = 2; used.has(name.toLowerCase()); n++) name = base + ' ' + n
  return name
}

export function StartCustomer({
  reports,
  demo,
  save,
  cancel,
}: {
  reports: Report[]
  demo: boolean
  save: Submit
  cancel: () => void
}) {
  const [plan, pick] = useState<Plan>('pilot')
  const p = plans[plan]
  return (
    <section className="panel pad r-welcome">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new window.FormData(e.currentTarget)
          const value = (key: string) => String(f.get(key) ?? '').trim()
          save({
            type: 'onboard',
            name: value('customer'),
            scope: value('scope'),
            plan,
            confirm: true,
            ...(!demo ? { reader: value('reader'), reviewer: value('reviewer') } : {}),
          })
        }}
      >
        <div>
          <div className="eyebrow">{demo ? 'Sample setup' : 'Owner setup'}</div>
          <h2>New customer</h2>
        </div>
        <label>
          Customer name
          <input
            name="customer"
            required
            minLength={2}
            maxLength={90}
            placeholder="Organization or team"
            defaultValue={demo ? sampleName(reports) : ''}
          />
        </label>
        <label>
          Model or process
          <input
            name="scope"
            required
            minLength={2}
            maxLength={75}
            placeholder="The exact scope to review"
            defaultValue={demo ? 'Atlas 40' : ''}
          />
        </label>
        {demo ? (
          <p>Lee will act as the reader and Nia as the reviewer. Both are fictional.</p>
        ) : (
          <>
            <label>
              Reader email
              <input name="reader" type="email" autoComplete="off" required maxLength={200} />
            </label>
            <label>
              Independent reviewer email
              <input name="reviewer" type="email" autoComplete="off" required maxLength={200} />
            </label>
            <small>
              Use two authorized accounts other than your own. These seven-day invitations appear
              inside Webume only. This owner-only site cannot admit other users.
            </small>
          </>
        )}
        <label>
          Test package
          <span className="r-picker">
            <select value={plan} onChange={(e) => pick(e.target.value as Plan)}>
              <option value="pilot">Pilot · 5 matches</option>
              <option value="team">Team · 12 matches per month</option>
            </select>
            <ChevronDown aria-hidden size={18} />
          </span>
        </label>
        <label className="check">
          <input required type="checkbox" />
          {demo
            ? 'Use fictional records for this rehearsal.'
            : 'I can create both memberships and this test invoice.'}
        </label>
        <div className="actions">
          <button className="btn" type="submit">
            Create customer and invoice
          </button>
          <button className="link" type="button" onClick={cancel}>
            Cancel setup
          </button>
        </div>
      </form>
      <aside className="stack">
        <FileCheck2 size={34} className="gold" />
        <h3>{p.label} package</h3>
        <div>
          <strong className="r-quote">{dollars(p.cents)}</strong>{' '}
          {p.recurring ? 'per month' : 'one time'}
        </div>
        <p>
          {p.uses} matched comparisons {p.recurring ? 'each month' : 'over 30 days'}. Time starts
          after the test payment is confirmed.
        </p>
        <small>
          Creates one open invoice. No charge, email or subscription starts here. Expert review and
          licensing are separate steps.
        </small>
      </aside>
    </section>
  )
}

export function Progress({
  report: r,
  desk,
  invoices,
}: Pick<Props, 'report' | 'desk' | 'invoices'>) {
  const b = r.bills.find((x) => x.state !== 'Void')
  const steps = [
    { label: 'Reader joined', done: !!r.setup.joined },
    { label: 'Reviewer qualified', done: !!r.setup.reviewers },
    { label: 'Active license', done: r.setup.licensed },
    {
      label: 'Funded package',
      done: b?.state === 'Active' && !b.failedAt && !r.paused && !b.stale,
    },
    { label: 'First funded review', done: !!r.usage.reviewed },
  ]
  return (
    <section className="panel pad stack r-setup">
      <div className="line">
        <h2>Customer setup</h2>
        <b className="gold">
          {steps.filter((x) => x.done).length} of {steps.length} complete
        </b>
      </div>
      <div className="r-stages">
        {steps.map((x) => (
          <div key={x.label} className={x.done ? 'is-done' : ''}>
            {x.done ? (
              <CheckCircle2 aria-label="Complete" size={19} />
            ) : (
              <Circle aria-label="Pending" size={19} />
            )}
            {x.label}
          </div>
        ))}
      </div>
      <small>
        {r.setup.scope || 'All processes'} · {r.setup.invites} invitations pending ·{' '}
        {r.setup.reports} current reports · {r.setup.followUps} reader requests awaiting scheduling
      </small>
      <div className="actions">
        <a href={desk} className="link">
          Manage team and licenses
        </a>
        {b && (
          <button className="link" onClick={invoices}>
            Review package
          </button>
        )}
        <a className="link" href={desk + '&tab=reports'}>
          Prepare a private pilot report
        </a>
      </div>
    </section>
  )
}

export function Operations({
  report: r,
  demo,
  provider,
  save,
  invoices,
  royalties,
}: Props & { provider: Statement['provider']; save: Submit }) {
  const o = r.operations,
    scan = o.scan,
    recipient = o.recipient
  const connected = demo || provider.checkout,
    destination = demo || provider.connect
  const b = r.bills.find((x) => x.state !== 'Void')
  return (
    <div className="stack">
      <div className="r-layout">
        <section className="panel pad stack">
          <h2>
            <RefreshCw /> Payment checks
          </h2>
          <div className="line">
            <b>
              {o.outstanding} due · {o.failed} failed
            </b>
            <small>{o.eligible} eligible</small>
          </div>
          {scan && (
            <p role="status">
              Last run · {new Date(scan.at).toLocaleString()}
              <br />
              {scan.verified} checked · {scan.failed} failed
            </p>
          )}
          {demo ? (
            <p>Check simulated payments and disputes. This rehearsal never contacts Stripe.</p>
          ) : connected ? (
            <p>
              Check up to three Stripe test invoices at a time, oldest check first. Failed checks
              put affected uses and transfers on hold.
            </p>
          ) : (
            <p>Stripe test mode is disconnected. You can still check internal records here.</p>
          )}
          {connected && o.eligible > 0 && (
            <button className="btn" onClick={() => save({ type: 'reconcile', dueOnly: false })}>
              Check payments now
            </button>
          )}
          {(connected || o.automatic) && (
            <button
              className="btn ghost"
              onClick={() => save({ type: 'automatic', enabled: !o.automatic })}
            >
              {o.automatic ? 'Turn off automatic checks' : 'Enable automatic checks'}
            </button>
          )}
          <small>
            {o.automatic ? 'Automatic checks enabled.' : 'Automatic checks off.'} While this
            customer’s Revenue desk is open, check pending sessions every 15 minutes and paid
            invoices every six hours. No automatic transfers.
          </small>
        </section>
        <section className="panel pad stack">
          <h2>
            <Wallet /> Contributor readiness
          </h2>
          <div className="line">
            <span>Ledger checks</span>
            <b>{o.issues.length ? 'Review required' : 'No differences'}</b>
          </div>
          {o.issues.map((x) => (
            <small className="danger" key={x}>
              {x}
            </small>
          ))}
          <div className="line">
            <span>Undistributed royalties</span>
            <b>{dollars(r.metrics.remaining + r.metrics.heldAmount)}</b>
          </div>
          <div className="line">
            <span>On hold</span>
            <b>{dollars(r.metrics.heldAmount)}</b>
          </div>
          <div className="line">
            <span>Past transfers to review</span>
            <b>{dollars(r.metrics.flagged)}</b>
          </div>
          {recipient && (
            <div className="r-checks">
              <b>
                {ready(recipient) ? 'Destination checks passed' : 'Destination needs attention'}
              </b>
              <small>
                {demo ? 'Simulated' : 'Stripe test'} · {new Date(recipient.at).toLocaleString()}
              </small>
              {(
                [
                  ['details', 'Account details'],
                  ['transfers', 'Transfer capability'],
                  ['payouts', 'Payouts enabled'],
                  ['requirements', 'Verification requirements'],
                ] as const
              ).map(([key, label]) => (
                <div className="line" key={key}>
                  <span>{label}</span>
                  <b>{recipient[key] ? 'Passed' : 'Review'}</b>
                </div>
              ))}
            </div>
          )}
          {destination ? (
            <button className="btn ghost" onClick={() => save({ type: 'recipient' })}>
              {demo ? 'Simulate destination check' : 'Check test destination'}
            </button>
          ) : (
            <small>
              A Stripe Connect test destination is required. Live payouts stay disabled.
            </small>
          )}
          <small>
            Past checks describe the destination at that time. Each new sandbox transfer requires a
            fresh check and individual approval.
          </small>
          <button className="link" onClick={royalties}>
            Review contributor royalties
          </button>
        </section>
      </div>
      <article className="panel pad stack">
        <div className="line">
          <h2>Subscription and exceptions</h2>
          <button className="link" onClick={invoices}>
            Manage payments
          </button>
        </div>
        {b?.plan === 'team' && b.paid ? (
          <p>
            Team · {b.state} ·{' '}
            {b.stop
              ? 'Renewal stopped'
              : demo
                ? 'Manual sample renewal'
                : b.subscriptionState || 'Check subscription'}
            {b.until ? ' · Term ends ' + date(b.until) + ' UTC' : ''}
          </p>
        ) : (
          <p>
            {b?.plan === 'team'
              ? 'Team subscription pending test payment.'
              : 'No current monthly subscription.'}
          </p>
        )}
        {r.bills
          .filter(
            (x) =>
              x.failedAt ||
              x.disputed ||
              x.refunded ||
              x.stale ||
              (x.subscriptionState && !x.stop && x.subscriptionState !== 'active'),
          )
          .map((x) => (
            <div className="line r-exception" key={x.id}>
              <b>
                {x.number} · {x.state}
              </b>
              <span>
                {x.failedAt
                  ? 'Retry verification'
                  : x.disputed || x.refunded
                    ? 'Review affected royalties'
                    : x.stale
                      ? 'Payment verification overdue'
                      : 'Check subscription status'}
              </span>
            </div>
          ))}
      </article>
    </div>
  )
}
