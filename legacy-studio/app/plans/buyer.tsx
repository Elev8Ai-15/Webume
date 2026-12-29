'use client'
import { useState } from 'react'
import {
  Check,
  ShieldCheck,
  FileText,
  Layers,
  CalendarDays,
  LockKeyhole,
  BookOpenCheck,
} from 'lucide-react'
import { plans, type Plan } from '@/domain/billing'
import type { SalesView } from '@/domain/sales'
import type { Send } from './desk'
import { Ask, currency, date } from '../shared'

type View = Extract<SalesView, { kind: 'buyer' }>
type Lead = NonNullable<View['lead']>
type Props = { view: View; demo: boolean; sandbox: boolean; send: Send }
export function planText(key: Plan) {
  const p = plans[key]
  return p.label + ' · ' + currency(p.cents) + (p.recurring ? ' per month' : ' once')
}

function Example() {
  const [open, show] = useState(false)
  return (
    <section className="sale-hero">
      <div>
        <div className="eyebrow">Webume for teams</div>
        <h1>
          What would your best technician <em>notice?</em>
        </h1>
        <p>
          Compare a closed service ticket with a case reviewed by a specialist. See which clue
          changes the answer, then check it against what actually happened.
        </p>
      </div>
      <div className="sale-example">
        <div className="line">
          <span>
            <BookOpenCheck size={18} /> Fictional case
          </span>
          <span>Atlas 40</span>
        </div>
        <h2>Two lines. One crease.</h2>
        {open ? (
          <p>
            Both lines used the same carton lot. The crease followed the batch across machines. The
            closed record confirmed a stock variation.
          </p>
        ) : (
          <p>
            A carton seam splits during one shift. The team suspects a worn roller. A second line
            has the same problem.
          </p>
        )}
        <button className="link" aria-expanded={open} onClick={() => show(!open)}>
          {open ? 'Review the ticket' : 'Reveal the specialist’s clue'}
        </button>
      </div>
    </section>
  )
}
function Compare({ plan, pick }: { plan: Plan; pick: (p: Plan) => void }) {
  return (
    <div className="sale-plans" role="group" aria-label="Choose a test plan">
      {(['pilot', 'team'] as const).map((k) => {
        const p = plans[k]
        return (
          <button
            type="button"
            key={k}
            aria-pressed={plan === k}
            className="sale-tier"
            onClick={() => pick(k)}
          >
            <span className="line">
              <strong>
                {k === 'pilot' ? <CalendarDays /> : <Layers />}
                {p.label}
              </strong>
              <span className="sale-radio">{plan === k && <Check size={15} />}</span>
            </span>
            <span className="sale-price">
              {currency(p.cents)} <small>{p.recurring ? 'per month' : 'one time'}</small>
            </span>
            <span>
              {p.uses} matched tickets {p.recurring ? 'each month' : 'over 30 days'}
            </span>
            <small>
              {p.recurring
                ? 'Renews monthly until stopped. Unused matches expire.'
                : 'Ends automatically. No recurring payment.'}
            </small>
          </button>
        )
      })}
    </div>
  )
}
function SelectPlan({ view, demo, send }: Props) {
  const [plan, pick] = useState<Plan>('pilot')
  return (
    <>
      <Example />
      <form
        className="sale-select"
        onSubmit={(e) => {
          e.preventDefault()
          send({ type: 'choose', plan, confirm: true })
        }}
      >
        <div className="line">
          <h2>Choose your plan</h2>
          <small>Proposed prices in USD · Test only</small>
        </div>
        <Compare plan={plan} pick={pick} />
        <p>
          Each match reveals one licensed clue and its limits. An unmatched ticket uses none of your
          allowance. A reviewer checks your answer against the closed record.
        </p>
        <div className="sale-bar">
          <label className="check">
            <input type="checkbox" required />{' '}
            {demo
              ? 'Save this fictional choice for the sample owner.'
              : 'Share my sign-in email (' +
                view.email +
                ') and plan selection with ' +
                view.host +
                ' for review.'}{' '}
            No payment or subscription starts here.
          </label>
          <button className="btn">
            <LockKeyhole />
            Save {plans[plan].label} plan
          </button>
        </div>
      </form>
    </>
  )
}
function RequestForm({ lead, demo, view, send }: Props & { lead: Lead }) {
  const [plan, pick] = useState(lead.plan)
  const retail = lead.email === 'retail@example.org'
  const rehearsal = demo && !!lead.entry
  return (
    <form
      className="panel pad"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new window.FormData(e.currentTarget)
        const value = (k: string) => String(f.get(k) ?? '').trim()
        send({
          type: 'submit',
          plan,
          name: value('name'),
          company: value('company'),
          scope: value('scope'),
          goal: value('goal'),
          confirm: true,
        })
      }}
    >
      <h2>Tell us about your team</h2>
      {rehearsal && (
        <small>
          The sample request uses an approved Atlas 40 packaging case. Keep all details fictional.
        </small>
      )}
      <small>
        Use a closed incident. Leave out names of third parties, ticket IDs and confidential
        details.
      </small>
      <div className="sale-fields">
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            minLength={2}
            maxLength={70}
            required
            defaultValue={lead.name ?? view.name ?? ''}
          />
        </label>
        <label>
          Organization
          <input
            name="company"
            autoComplete="organization"
            minLength={2}
            maxLength={90}
            required
            defaultValue={
              lead.company ??
              (rehearsal
                ? 'Oak & Pine Packaging'
                : demo
                  ? retail
                    ? 'Willow Retail'
                    : 'Lantern Packaging'
                  : '')
            }
          />
        </label>
        <label>
          Process or equipment
          <input
            name="scope"
            readOnly={rehearsal}
            required
            minLength={2}
            maxLength={75}
            placeholder="Model or process"
            defaultValue={lead.scope ?? (demo ? (retail ? 'Cycle count' : 'Atlas 40') : '')}
          />
        </label>
        <label>
          Plan selection
          <select value={plan} onChange={(e) => pick(e.target.value as Plan)}>
            {(['pilot', 'team'] as const).map((k) => (
              <option value={k} key={k}>
                {planText(k)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        What do you want to learn?
        <textarea
          name="goal"
          minLength={12}
          required
          maxLength={420}
          rows={3}
          defaultValue={
            lead.goal ??
            (demo
              ? retail
                ? 'Check when a handoff made inventory counts drift.'
                : 'Find out why cartons from the same batch split on two lines.'
              : '')
          }
        />
      </label>
      <label className="check">
        <input type="checkbox" required />I can share these details with {view.host} and request
        reader access for {lead.email}.{' '}
        {lead.entry && !demo
          ? 'This requests a review only. Payment requires a separate checkout.'
          : 'This is a test request only.'}
      </label>
      <button className="btn">
        {lead.status === 'Saved' ? 'Submit request' : 'Resubmit request'}
      </button>
    </form>
  )
}
function Onboarding({ lead, demo }: { lead: Lead; demo: boolean }) {
  const o = lead.order!,
    flow = o.onboarding!
  const base = '?mode=' + (demo ? 'sample' : 'personal') + '&org=' + o.org
  const unavailable = flow.removed || o.paused
  const message = flow.removed
    ? 'Ask the owner to review your membership.'
    : o.paused
      ? 'Matching is paused. You can still manage an existing payment.'
      : !o.joined
        ? o.invite
          ? 'Review the invitation and accept the reader role with the same account.'
          : flow.released
            ? 'Your invitation has expired. Contact the owner.'
            : 'The owner will release your invitation after setup.'
        : !flow.authorized
          ? 'The owner is checking the reviewer, case license and payment settings.'
          : o.ready
            ? 'You can now compare a closed case with licensed experience.'
            : flow.settled
              ? 'Matching needs owner approval, available uses and current case coverage.'
              : 'Check your payment status before starting a match.'
  return (
    <section className="panel pad stack">
      <div className="line">
        <h2>{lead.company}</h2>
        <b className="sale-tag">{o.state}</b>
      </div>
      <b>{planText(lead.plan)}</b>
      <p>{message}</p>
      <div className="actions">
        {!unavailable && o.invite && (
          <a className="btn" href={'/beta' + base}>
            Review reader invitation
          </a>
        )}
        {!flow.removed && o.joined && flow.authorized && (
          <a className={o.ready ? 'link' : 'btn'} href={'/commerce' + base}>
            {demo ? 'Open payment rehearsal' : 'Open payments'}
          </a>
        )}
        {!unavailable && o.joined && (
          <a className={o.ready ? 'btn' : 'link'} href={'/beta' + base}>
            {demo ? 'View sample team' : 'View my team'}
          </a>
        )}
      </div>
      <small>
        {demo
          ? 'The rehearsal includes both roles, an approved case and simulated checkout. No money moves.'
          : 'An approved request carries no charge. Only the assigned buyer can complete checkout. Site access is separate.'}
      </small>
    </section>
  )
}
function Order({ lead, demo, sandbox, send }: Props & { lead: Lead }) {
  const o = lead.order!
  const plan = plans[lead.plan]
  if (lead.entry && o.onboarding) return <Onboarding lead={lead} demo={demo} />
  return (
    <section className="panel pad stack">
      <div className="line">
        <h2>{planText(lead.plan)}</h2>
        <b className="sale-tag">{o.state}</b>
      </div>
      <p>
        Test invoice {o.number} · {o.remaining} of {plan.uses} matches left
        {o.until ? ' · Term ends ' + date(o.until) + ' UTC' : ''}
      </p>
      {o.paused ? (
        <p>Activity is paused. Contact the organization owner.</p>
      ) : !o.joined ? (
        o.invite ? (
          <>
            <p>
              Accept your reader invitation to continue. Access is restricted to your sign-in
              account.
            </p>
            <button className="btn" onClick={() => send({ type: 'join', confirm: true })}>
              Accept reader invitation
            </button>
          </>
        ) : (
          <p>The invitation has expired or access has ended. Contact the owner.</p>
        )
      ) : (
        <>
          {o.renewal && (
            <a
              className="btn ghost"
              href={
                '/renewals?mode=' +
                (demo ? 'sample' : 'personal') +
                '&org=' +
                encodeURIComponent(o.org) +
                (demo ? '&as=buyer' : '')
              }
            >
              Review renewal
            </a>
          )}
          {o.canPay &&
            (demo || sandbox ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  send({ type: 'checkout', confirm: true })
                }}
              >
                <label className="check">
                  <input required type="checkbox" />I understand this {currency(plan.cents)} test
                  package {plan.recurring ? 'renews monthly until stopped' : 'ends after 30 days'}.
                  A separate license is required for matches. No real funds will move.
                </label>
                <button className="btn">
                  {demo ? 'Simulate payment' : 'Open Stripe test checkout'}
                </button>
              </form>
            ) : (
              <p>Test checkout is disconnected. Your approved request is saved.</p>
            ))}
          {o.canRefresh && sandbox && (
            <button className="btn ghost" onClick={() => send({ type: 'refresh', confirm: true })}>
              Refresh test payment
            </button>
          )}
          {o.paid && (
            <p>
              {o.ready
                ? 'Your team has an active license and funded matches.'
                : o.state === 'Active'
                  ? 'Your package is funded. A current payment check and an active license are required before comparing tickets.'
                  : 'Check the invoice status with your owner before comparing more tickets.'}
            </p>
          )}
          {o.paid && plan.recurring && (
            <small>{o.stop ? 'Renewal stopped.' : 'Monthly test renewal is enabled.'}</small>
          )}
          {o.canStop && (demo || sandbox) && (
            <Ask
              label="Stop test renewal"
              button="Confirm stop"
              run={() => send({ type: 'stop', confirm: true })}
            />
          )}
          {o.funded && (
            <a
              className="btn"
              href={
                '/activate?mode=' +
                (demo ? 'sample' : 'personal') +
                '&org=' +
                o.org +
                (demo ? '&as=reader' : '')
              }
            >
              First match guide
            </a>
          )}
          <a
            className="link"
            href={
              '/partners?mode=' +
              (demo ? 'sample' : 'personal') +
              '&org=' +
              o.org +
              (demo ? '&as=reader' : '')
            }
          >
            Open reader desk
          </a>
        </>
      )}
    </section>
  )
}
export function Buyer(props: Props) {
  const { view, demo, send } = props
  const l = view.lead
  if (!l) return <SelectPlan {...props} />
  const steps: [string, boolean][] = [
    ['Plan saved', true],
    ['Request submitted', !!l.submitted],
    ['Owner approval', !!l.order],
    ...(l.entry
      ? ([
          ['Invitation released', !!l.order?.onboarding?.released],
          ['Reader joined', !!l.order?.joined],
          ['Checkout authorized', !!l.order?.onboarding?.authorized],
          ['Payment verified', !!l.order?.onboarding?.settled],
        ] as [string, boolean][])
      : ([['Test payment', !!l.order?.funded]] as [string, boolean][])),
    ['Licensed access', !!l.order?.ready],
  ]
  const editing = l.status === 'Saved' || l.status === 'Changes requested'
  return (
    <>
      <div className="sale-head">
        <div className="eyebrow">{view.host}</div>
        <h1>
          Your <em>request</em>
        </h1>
      </div>
      <div className="sale-columns">
        <div className="stack">
          {l.note && (
            <div className="sale-note">
              <b>Owner feedback</b>
              <p>{l.note}</p>
            </div>
          )}
          {editing ? (
            <RequestForm {...props} lead={l} />
          ) : l.order ? (
            <Order {...props} lead={l} />
          ) : (
            <section className="panel pad stack">
              <FileText className="gold" />
              <h2>{l.status === 'Requested' ? 'Sent for review' : 'Request declined'}</h2>
              <p>
                {l.company} · {l.scope}
              </p>
              <p>{l.goal}</p>
              {l.status === 'Requested' && (
                <p>
                  {demo
                    ? 'Switch to the owner to review this fictional request.'
                    : 'Return to My requests to check for an owner decision.'}
                </p>
              )}
              {demo && l.status === 'Requested' && (
                <a className="btn" href="/plans?mode=sample&desk=owner">
                  Review as owner
                </a>
              )}
            </section>
          )}
          {!l.order && (
            <Ask
              label="Withdraw request"
              button="Confirm withdrawal"
              run={() => send({ type: 'withdraw', confirm: true })}
            />
          )}
        </div>
        <aside className="panel pad stack sale-progress">
          <h2>Getting started</h2>
          {steps.map(([label, met], i) => (
            <div key={label} className="sale-step">
              <span className={met ? 'met' : ''}>{met ? <Check size={16} /> : i + 1}</span>
              {label}
              <i className="sale-accessible">{met ? ' complete' : ' pending'}</i>
            </div>
          ))}
          <small>
            {planText(l.plan)} · {l.status}
          </small>
          <small>
            <ShieldCheck size={17} /> Only approved, licensed cases can be matched.
          </small>
        </aside>
      </div>
    </>
  )
}
