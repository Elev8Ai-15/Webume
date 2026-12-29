'use client'
import { useState } from 'react'
import { CircleCheck, Copy, Download, KeyRound, BarChart3, MailOpen } from 'lucide-react'
import { channels, type SalesView } from '@/domain/sales'
import type { SalesSnapshot } from '@/domain/sales-store'
import { plans } from '@/domain/billing'
import { currency, csv, Ask, date } from '../shared'
import type { Send } from './desk'
import { planText } from './buyer'
import { Acquisition } from './acquisition'

type View = Extract<SalesView, { kind: 'owner' }>
type Row = View['rows'][number]
function Campaigns({ view, send }: { view: View; send: Send }) {
  const [copied, copy] = useState('')
  const [tourCopied, setTour] = useState('')
  const [source, pick] = useState<string>('Direct')
  const existing = view.offers.some((x) => x.source === source)
  return (
    <section id="campaign-links" className="panel pad stack">
      <h2>
        <KeyRound /> Private links
      </h2>
      <p>
        Choose how you plan to share the offer. Only signed-in people who already have site access
        can save a request. Sharing a link never grants site access. Use the demo link for
        controlled onboarding or the original link for a test invoice.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new window.FormData(e.currentTarget)
          send({
            type: 'open',
            host: String(f.get('host')),
            source: source as (typeof channels)[number],
            confirm: true,
          })
        }}
      >
        <label>
          Studio name shown to buyers
          <input
            name="host"
            required
            minLength={2}
            maxLength={80}
            placeholder="Your organization"
            defaultValue={view.offers[0]?.host}
          />
        </label>
        <label>
          Acquisition channel
          <select value={source} onChange={(e) => pick(e.target.value)}>
            {channels.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {existing && (
          <label className="check">
            <input type="checkbox" required />
            Replace the old {source} link. Existing requests will stay available.
          </label>
        )}
        <button className="btn">{existing ? 'Replace link' : 'Create private link'}</button>
        <small>Links expire in 14 days. No email is sent.</small>
      </form>
      {view.offers.map((x) => {
        const link = location.origin + '/plans#offer=' + x.id
        const tour = location.origin + '/discover#offer=' + x.id
        return (
          <div key={x.id} className="sale-inset stack">
            <b>
              {x.source} · {x.host}
            </b>
            <small>Expires {new Date(x.expires).toLocaleString()}</small>
            <label>
              Customer demo
              <input
                aria-label={x.source + ' demo link'}
                readOnly
                value={tour}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button
              className="link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(tour)
                  setTour(x.id)
                } catch {
                  setTour('manual' + x.id)
                }
              }}
            >
              <Copy size={16} />
              {tourCopied === x.id
                ? 'Demo link copied'
                : tourCopied === 'manual' + x.id
                  ? 'Select the demo link to copy it'
                  : 'Copy demo link'}
            </button>
            <small>Original test offer</small>
            <input
              aria-label={x.source + ' link'}
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <div className="line">
              <button
                className="link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link)
                    copy(x.id)
                  } catch {
                    copy('manual' + x.id)
                  }
                }}
              >
                <Copy size={16} />
                {copied === x.id
                  ? 'Copied'
                  : copied === 'manual' + x.id
                    ? 'Select and copy manually'
                    : 'Copy link'}
              </button>
              <Ask
                label="Close link"
                button="Confirm closure"
                run={() => send({ type: 'close', id: x.id, confirm: true })}
              />
            </div>
          </div>
        )
      })}
    </section>
  )
}
function Metrics({ view }: { view: View }) {
  const m = view.metrics
  const items = [
    ['Saved', m.saved],
    ['Requested', m.requested],
    ['Approved', m.approved],
    ['Funded', m.funded],
    ['First use', m.used],
    ['Reviewed', m.reviewed],
    ['Confirmed', m.confirmed],
  ] as const
  const rows = [
    ...view.channels.map((x) => ({ ...x, name: x.source })),
    ...view.plans.map((x) => ({ ...x, name: plans[x.plan].label })),
  ]
  const exportRows = () =>
    csv(
      [
        [
          'Group',
          'Saved',
          'Requested',
          'Approved',
          'Funded',
          'First use',
          'Reviewed',
          'Confirmed',
          'Funded USD',
          'Conversion percent',
        ],
        ...[...rows, { ...m, name: 'All requests' }].map((x) => [
          x.name,
          x.saved,
          x.requested,
          x.approved,
          x.funded,
          x.used,
          x.reviewed,
          x.confirmed,
          x.cents / 100,
          x.rate ?? '',
        ]),
      ],
      'Webume-conversions',
    )
  return (
    <section className="panel pad stack sales-metrics">
      <div className="line">
        <h2>
          <BarChart3 /> Test offer conversion
        </h2>
        <button className="link" onClick={exportRows}>
          <Download /> Export summary
        </button>
      </div>
      <div className="sale-metrics">
        {items.map(([label, n]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{n}</b>
            <progress max={m.saved || 1} value={n} aria-label={label} />
          </div>
        ))}
      </div>
      <div className="line">
        <div>
          <strong>{m.rate === undefined ? '—' : m.rate + '%'}</strong> of requests funded
        </div>
        <div>
          <strong>{currency(m.cents)}</strong> in first test payments
        </div>
      </div>
      <small>
        Only original test offers appear here. Counts start when someone saves a plan. Funding
        counts the first invoice once, excluding holds, disputes and refunds. First use means a
        matched ticket on that invoice. Reviewed teams have at least one grade. Confirmed teams have
        at least one answer judged correct with a material clue.
      </small>
      <details>
        <summary>Compare channels and plans</summary>
        <div
          className="sale-table"
          role="region"
          aria-label="Conversion by channel and plan"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[
                  'Group',
                  'Saved',
                  'Requested',
                  'Approved',
                  'Funded',
                  'First use',
                  'Reviewed',
                  'Confirmed',
                  'Rate',
                  'Test USD',
                ].map((x) => (
                  <th key={x} scope="col">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.name}>
                  <th scope="row">{x.name}</th>
                  <td>{x.saved}</td>
                  <td>{x.requested}</td>
                  <td>{x.approved}</td>
                  <td>{x.funded}</td>
                  <td>{x.used}</td>
                  <td>{x.reviewed}</td>
                  <td>{x.confirmed}</td>
                  <td>{x.rate === undefined ? '—' : x.rate + '%'}</td>
                  <td>{currency(x.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
function Review({ row: r, demo, send }: { row: Row; demo: boolean; send: Send }) {
  const [decision, choose] = useState('approve')
  const base = '?mode=' + (demo ? 'sample' : 'personal') + '&org=' + r.order?.org
  return (
    <article className="sale-request stack">
      <div className="line">
        <small>
          {r.source} · {date(r.updated)} UTC
        </small>
        <span className="sale-tag">{r.order?.funded ? 'Funded' : r.status}</span>
      </div>
      <h3>{r.company ?? r.email ?? 'Withdrawn request'}</h3>
      {r.company && (
        <span>
          {r.name} · {r.email}
        </span>
      )}
      <b>{planText(r.plan)}</b>
      {r.entry && (
        <small>
          Customer demo ·{' '}
          {r.entry === 'retail'
            ? 'Retail case completed'
            : r.entry === 'packaging'
              ? 'Packaging case completed'
              : 'Went directly to plans'}
        </small>
      )}
      {r.goal && (
        <p>
          {r.scope} · {r.goal}
        </p>
      )}
      {r.note && <div className="sale-inset">Your feedback · {r.note}</div>}
      {r.status === 'Requested' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const f = new window.FormData(e.currentTarget)
            if (decision === 'approve')
              send({
                type: 'approve',
                id: r.id,
                ...(r.entry ? { controlled: true as const } : {}),
                confirm: true,
                ...(demo ? {} : { reviewer: String(f.get('reviewer')) }),
              })
            else
              send({
                type: 'reply',
                id: r.id,
                decision: decision === 'revise' ? 'revise' : 'decline',
                note: String(f.get('note')),
                confirm: true,
              })
          }}
        >
          <label>
            Review decision
            <select value={decision} onChange={(e) => choose(e.target.value)}>
              <option value="approve">
                {r.entry ? 'Approve controlled onboarding' : 'Approve and prepare test invoice'}
              </option>
              <option value="revise">Ask for changes</option>
              <option value="decline">Decline request</option>
            </select>
          </label>
          {decision === 'approve' ? (
            <>
              {!demo && (
                <label>
                  Independent reviewer email
                  <input required name="reviewer" type="email" maxLength={200} />
                </label>
              )}
              <label key="confirm" className="check">
                <input required type="checkbox" />
                {r.entry ? (
                  demo ? (
                    'Prepare this fictional team with a reviewer, licensed case and simulated checkout.'
                  ) : (
                    'Create this team with both invitations on hold. Release and payment authorization are separate steps. No charge or email will be sent.'
                  )
                ) : (
                  <>
                    Create this team, its{' '}
                    {demo ? 'fictional seats' : 'reader and reviewer invitations'} and one{' '}
                    {currency(plans[r.plan].cents)} test invoice. The buyer may use test checkout.
                    No payment will be taken now.
                  </>
                )}
              </label>
            </>
          ) : (
            <label>
              Feedback for the buyer
              <textarea required rows={3} name="note" minLength={5} maxLength={300} />
            </label>
          )}
          <button className="btn">
            {decision === 'approve'
              ? r.entry
                ? 'Approve and prepare team'
                : 'Approve and create invoice'
              : decision === 'revise'
                ? 'Request changes'
                : 'Decline request'}
          </button>
        </form>
      )}
      {r.order?.onboarding && (
        <div className="sale-inset stack">
          <b>{r.order.ready ? 'Matching open' : r.order.state}</b>
          <small>
            {r.order.onboarding.removed
              ? 'Membership removed'
              : r.order.joined
                ? 'Reader joined'
                : r.order.invite
                  ? 'Waiting for reader acceptance'
                  : r.order.onboarding.released
                    ? 'Invitation expired'
                    : 'Invitations on hold'}
          </small>
          <div className="actions">
            <a className="link" href={'/rollout' + base}>
              Customer rollout
            </a>
            <a className="link" href={'/beta' + base}>
              Check team
            </a>
            <a className="btn" href={'/commerce' + base}>
              {demo ? 'Open payment rehearsal' : 'Open payments'}
            </a>
            {demo && (
              <a className="link" href="/discover?mode=sample">
                Return as customer
              </a>
            )}
          </div>
        </div>
      )}
      {r.order && !r.order.onboarding && (
        <>
          <div className="line">
            <span>
              {r.order.number} · {r.order.state}
            </span>
            {r.order.firstUse && (
              <b>
                <CircleCheck size={16} /> First match
              </b>
            )}
          </div>
          <div className="actions">
            <a className="btn" href={'/activate' + base}>
              {r.order.firstReview ? 'Review results' : 'First match guide'}
            </a>
            <a className="link" href={'/revenue' + base}>
              Revenue desk
            </a>
            <a className="link" href={'/retention' + base}>
              Customer retention
            </a>
            <a className="link" href={'/launch' + base}>
              Launch checks
            </a>
            {demo && (
              <a
                className="btn ghost"
                href={
                  '/plans?mode=sample&buyer=' +
                  (r.email === 'retail@example.org' ? 'retail' : 'service')
                }
              >
                Return as customer
              </a>
            )}
          </div>
        </>
      )}
    </article>
  )
}
export function Owner({
  view,
  demo,
  send,
  mine,
  readiness,
}: {
  view: View
  demo: boolean
  send: Send
  mine: SalesSnapshot['mine']
  readiness: SalesSnapshot['readiness']
}) {
  const [filter, select] = useState('All')
  const rows = view.rows
    .filter(
      (x) => filter === 'All' || (filter === 'Funded' ? x.order?.funded : x.status === filter),
    )
    .sort((a, b) => Number(b.status === 'Requested') - Number(a.status === 'Requested'))
  return (
    <>
      <div className="sale-head">
        <span className="eyebrow">
          {demo ? 'Fictional customers · Sample' : 'Private studio · Owner'}
        </span>
        <h1>
          Sales <em>desk</em>
        </h1>
      </div>
      {!!mine.length && (
        <section className="panel pad stack">
          <h2>My requests</h2>
          {mine.map((x) => (
            <a key={x.id} className="link" href={'/plans?request=' + x.id}>
              {x.host} · Open request {x.id.slice(0, 6)}
            </a>
          ))}
        </section>
      )}
      {demo && (
        <a className="link" href="/activate?mode=sample">
          Try guided activation
        </a>
      )}
      <Acquisition data={view.acquisition} demo={demo} flags={readiness} />
      <Metrics view={view} />
      <div className="sale-columns">
        <section className="panel pad stack">
          <div className="line">
            <h2>Customer requests</h2>
            <select
              aria-label="Filter requests"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {[
                'All',
                'Saved',
                'Requested',
                'Changes requested',
                'Approved',
                'Funded',
                'Declined',
                'Withdrawn',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {!rows.length && (
            <div className="sale-inset stack">
              <MailOpen className="gold" />
              <b>{filter === 'All' ? 'No saved plans yet' : 'No requests match this filter.'}</b>
              {demo && (
                <a className="link" href="/plans?mode=sample">
                  Try the customer experience
                </a>
              )}
            </div>
          )}
          {rows.map((r) => (
            <Review key={r.id} row={r} demo={demo} send={send} />
          ))}
        </section>
        <aside className="stack">
          {demo ? (
            <div className="panel pad stack">
              <h2>Try both sides</h2>
              <p>
                Use Morgan to request a packaging pilot or Alex for a retail team. Return here to
                approve the request. The customer can then simulate payment.
              </p>
              <a className="link" href="/plans?mode=sample">
                Open Morgan’s plans
              </a>
              <a className="link" href="/plans?mode=sample&buyer=retail">
                Open Alex’s plans
              </a>
            </div>
          ) : (
            <Campaigns view={view} send={send} />
          )}
          <a className="link" href={'/revenue?mode=' + (demo ? 'sample' : 'personal')}>
            View all test invoices
          </a>
        </aside>
      </div>
    </>
  )
}
