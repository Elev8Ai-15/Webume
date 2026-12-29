'use client'
import { ChartNoAxesCombined, Download } from 'lucide-react'
import type { SalesView } from '@/domain/sales'
import type { SalesSnapshot } from '@/domain/sales-store'
import { csv, dollars } from '../shared'

type Pipeline = Extract<SalesView, { kind: 'owner' }>['acquisition']
const labels = [
  'Saved',
  'Demo finished',
  'Requested',
  'Approved',
  'Joined',
  'Checkout opened',
  'First payment',
  'First match',
  'Matching open',
  'First payments USD',
  'Funded %',
]
function values(m: Pipeline['totals']) {
  return [
    m.saved,
    m.completed,
    m.requested,
    m.approved,
    m.joined,
    m.started,
    m.funded,
    m.used,
    m.ready,
    m.cents / 100,
    m.rate ?? '',
  ]
}
export function Acquisition({
  data,
  demo,
  flags,
}: {
  data: Pipeline
  demo: boolean
  flags: SalesSnapshot['readiness']
}) {
  const m = data.totals
  const segments = [
    ...data.channels.map((r) => ['Channel', r.source, ...values(r)]),
    ...data.examples.map((r) => [
      'Demo',
      r.entry === 'plans' ? 'Plans only' : r.entry === 'retail' ? 'Retail' : 'Packaging',
      ...values(r),
    ]),
  ]
  const stats = [
    ['Saved', m.saved],
    ['Requested', m.requested],
    ['Approved', m.approved],
    ['Joined', m.joined],
    ['Checkout opened', m.started],
    ['First payment', m.funded],
    ['First match', m.used],
  ] as const
  const settings =
    flags &&
    ([
      ['Account and price checks', flags.catalog],
      ['Named buyer list', flags.buyers],
      ['Live checkout', flags.checkout],
      ['Refunds', flags.refunds],
      ['Reconciliation switch', flags.monitoring],
      ['Invitation email and domain', flags.mail],
    ] as const)
  return (
    <section className="panel pad stack sales-metrics">
      <div className="line">
        <h2>
          <ChartNoAxesCombined /> Customer onboarding
        </h2>
        <button
          className="link"
          onClick={() =>
            csv(
              [
                ['Environment', 'Group', 'Segment', ...labels],
                ...[['Total', 'All', ...values(m)], ...segments].map((row) => [
                  demo ? 'Sample' : 'Personal',
                  ...row,
                ]),
              ],
              'Webume-onboarding',
            )
          }
        >
          <Download /> Export onboarding
        </button>
      </div>
      <div className="sale-metrics">
        {stats.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value}</b>
            <progress aria-label={label} value={value} max={m.saved || 1} />
          </div>
        ))}
      </div>
      <div className="line">
        <span>
          <strong>{m.rate === undefined ? '—' : m.rate + '%'}</strong> of submitted requests funded
        </span>
        <span>
          <strong>{dollars(m.cents)}</strong> in {demo ? 'simulated' : 'verified'} first payments
        </span>
      </div>
      <small>
        {m.completed} saved after completing a demo · {m.ready} with matching open now. Counts start
        at plan save. The first payment counts once and excludes holds, disputes and refunds. Demo
        completion is reported by the browser. No page views or individual answers are tracked.
      </small>
      <details>
        <summary>Compare demo results and channels</summary>
        <div className="sale-table" tabIndex={0} role="region" aria-label="Onboarding results">
          <table>
            <thead>
              <tr>
                {['Segment', ...labels].map((l) => (
                  <th key={l} scope="col">
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {segments.map(([group, name, ...rest]) => (
                <tr key={name}>
                  <th scope="row">
                    {group} · {name}
                  </th>
                  {rest.map((x, i) => (
                    <td key={labels[i]}>{x === '' ? '—' : x}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          The rows group the same requests in two ways. Each request belongs to one channel and one
          demo category.
        </small>
      </details>
      {settings && (
        <details>
          <summary>
            Launch settings · {settings.filter((x) => x[1]).length} of {settings.length} configured
          </summary>
          {settings.map(([label, ok]) => (
            <div key={label} className="line ac-setting">
              <span>{label}</span>
              <b>{ok ? 'Configured' : 'Missing or off'}</b>
            </div>
          ))}
          <p>
            These checks show configuration only. Check the account and prices in Customer rollout,
            verify the sender in Payments and confirm the schedule in the host logs. Grant site
            access separately.
          </p>
          <a className="link" href="/rollout?mode=personal">
            Check rollout settings
          </a>
        </details>
      )}
      <div className="line">
        <a className="btn ghost" href={'/discover?mode=' + (demo ? 'sample' : 'personal')}>
          {demo ? 'Try customer onboarding' : 'Preview the customer demo'}
        </a>
        {!demo && (
          <button
            className="link"
            onClick={() => {
              const form = document.getElementById('campaign-links')
              form?.scrollIntoView?.({ block: 'start' })
              form?.querySelector('input')?.focus({ preventScroll: true })
            }}
          >
            Create a demo link
          </button>
        )}
      </div>
    </section>
  )
}
