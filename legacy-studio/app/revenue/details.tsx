'use client'
import { Printer, Download, Banknote, PackageOpen, LockKeyhole } from 'lucide-react'
import { plans, type BillingCommand, type Report } from '@/domain/billing'
import type { Statement } from '@/domain/revenue-store'
import { Ask, csv, date } from '../shared'
import { Status } from '../partners/forms'
export const dollars = (c: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: c % 100 ? 2 : 0,
  }).format((c || 0) / 100)
type Props = {
  report: Report
  demo: boolean
  save: (a: BillingCommand) => void
  provider: Statement['provider']
}
export function Offers({ report: r, save, demo }: Props) {
  if (r.paused) return <p className="notice">Resume the organization to offer a package.</p>
  if (r.renewalPending)
    return (
      <p className="notice">
        A renewal proposal reserves the next term. Review it in Renewals before creating another
        invoice.
      </p>
    )
  if (!r.canInvoice) return null
  return (
    <section className="stack">
      <div className="line">
        <h2>Choose a package</h2>
        <small>USD · proposed prices</small>
      </div>
      <div className="two">
        {(['pilot', 'team'] as const).map((key) => {
          const p = plans[key]
          return (
            <article className="panel pad stack offer" key={key}>
              <div className="line">
                <h3>{p.label}</h3>
                <PackageOpen className="gold" />
              </div>
              <div>
                <strong>{dollars(p.cents)}</strong>
                <span>{p.recurring ? ' / month' : ' once'}</span>
              </div>
              <p>
                {p.uses} matched tickets {p.recurring ? 'each month' : 'in 30 days'} across active
                licenses.{' '}
                {p.recurring ? 'Unused matches expire each month.' : 'Ends automatically.'}
              </p>
              <button
                className={'btn ' + (key === 'team' ? 'ghost' : '')}
                onClick={() => save({ type: 'invoice', plan: key })}
              >
                Create {p.label} invoice
              </button>
            </article>
          )
        })}
      </div>
      <small>
        Opening an invoice pauses new matches until payment or void. No email is sent.{' '}
        {demo
          ? 'Simulate payment to start the allowance.'
          : 'Confirm test payment through Stripe to start the allowance.'}{' '}
        Earlier activity stays outside billing. The original license limits still apply.
      </small>
    </section>
  )
}
export function Invoices(props: Props) {
  const { report: r, save, demo, provider } = props
  return (
    <section className="stack">
      {!r.bills.length && (
        <p className="notice">Create your first invoice to review the package terms.</p>
      )}
      {r.bills.map((b, i) => {
        const open = b.state === 'Open'
        const current = b === r.bills.find((v) => v.state !== 'Void')
        return (
          <article className="panel pad stack invoice" key={b.id}>
            <div className="line">
              <div>
                <small>
                  {demo ? 'Fictional invoice' : 'Test invoice'} · {b.number}
                </small>
                <h2>
                  {r.name} · {plans[b.plan].label}
                </h2>
              </div>
              <Status value={b.state} />
            </div>
            <div className="r-facts">
              <div>
                <small>Invoice total</small>
                <b>{dollars(b.cents)}</b>
              </div>
              <div>
                <small>Issued · UTC</small>
                {date(b.created)}
              </div>
              <div>
                <small>Collected · UTC</small>
                {b.paid ? date(b.paid) : '—'}
              </div>
              <div>
                <small>{b.until ? 'Term ends · UTC' : 'Term length'}</small>
                {b.until ? date(b.until) : plans[b.plan].term}
              </div>
            </div>
            <div className="line">
              <span>
                {b.paid ? b.uses - b.remaining + ' of ' : ''}
                {b.uses} matched tickets{b.paid ? ' used' : ''}
              </span>
              {b.plan === 'team' && b.paid && current && (
                <small>
                  {b.stop
                    ? 'Renewal stopped'
                    : demo
                      ? 'Manual renewal simulation'
                      : 'Stripe test subscription'}
                </small>
              )}
              {b.refunded > 0 && <b className="danger">{dollars(b.refunded)} refunded</b>}
            </div>
            {b.checked && (
              <small>
                {demo ? 'Last sample check' : 'Last Stripe check'} ·{' '}
                {new Date(b.checked).toLocaleString()}
              </small>
            )}
            <div className="actions">
              {open && b.renewal && (
                <a
                  className="btn ghost"
                  href={
                    '/renewals?mode=' +
                    (demo ? 'sample' : 'personal') +
                    '&org=' +
                    encodeURIComponent(r.id)
                  }
                >
                  Review customer checkout
                </a>
              )}
              {open && !b.renewal && demo && !r.paused && (
                <button
                  className="btn"
                  onClick={() => save({ type: 'collect', id: b.id, confirm: true })}
                >
                  Simulate payment
                </button>
              )}
              {open &&
                !b.renewal &&
                !demo &&
                !r.paused &&
                (provider.checkout ? (
                  <Ask
                    label="Open Stripe test checkout"
                    button="Continue to Stripe test"
                    run={() => save({ type: 'checkout', id: b.id, confirm: true })}
                  />
                ) : (
                  <small>
                    <LockKeyhole size={16} /> Stripe test checkout requires server configuration.
                  </small>
                ))}
              {open && !b.started && (
                <Ask
                  label="Void invoice"
                  button="Confirm void"
                  run={() => save({ type: 'void', id: b.id })}
                />
              )}
              {!demo && provider.checkout && (b.started || b.paid) && b.state !== 'Void' && (
                <button className="btn ghost" onClick={() => save({ type: 'sync', id: b.id })}>
                  Refresh Stripe status
                </button>
              )}
              {b.plan === 'team' && current && b.paid && !b.stop && (demo || provider.checkout) && (
                <Ask
                  label="Stop renewal"
                  button="Confirm cancellation"
                  run={() => save({ type: 'stop', id: b.id, confirm: true })}
                />
              )}
              {demo &&
                i === 0 &&
                b.plan === 'team' &&
                !b.stop &&
                b.state === 'Expired' &&
                !r.paused && (
                  <button
                    className="btn"
                    onClick={() => save({ type: 'renew', id: b.id, confirm: true })}
                  >
                    Simulate renewal
                  </button>
                )}
              {current && b.canResume && (demo || provider.checkout) && (
                <Ask
                  label="Resume renewal"
                  button="Confirm monthly renewal"
                  run={() => save({ type: 'resume', id: b.id, confirm: true })}
                />
              )}
              {demo && b.paid && !b.refunded && (
                <Ask
                  label={b.disputed ? 'Resolve dispute' : 'Simulate dispute'}
                  button={b.disputed ? 'Confirm resolution' : 'Confirm dispute'}
                  run={() => save({ type: 'dispute', id: b.id, open: !b.disputed, confirm: true })}
                />
              )}
              {demo && b.paid && !b.refunded && !b.disputed && (
                <Ask
                  label="Simulate refund"
                  button="Confirm full refund"
                  run={() => save({ type: 'refund', id: b.id, confirm: true })}
                />
              )}
              <button
                className="link"
                onClick={(e) => {
                  const paper = e.currentTarget.closest('article')
                  if (!paper) return
                  paper.classList.add('printing')
                  try {
                    window.print()
                  } finally {
                    paper.classList.remove('printing')
                  }
                }}
              >
                <Printer />
                Print invoice
              </button>
            </div>
            <small>
              Test record · No amount is payable. The allowance covers supported matches on closed
              tickets.
            </small>
          </article>
        )
      })}
      <Offers {...props} />
    </section>
  )
}
export function Awards({
  report: r,
  save,
  demo,
  provider,
  contributorTransfers,
}: Props & { contributorTransfers: boolean }) {
  return (
    <section className="stack">
      <div className="line">
        <h2>Contributor royalties</h2>
        {r.awards.length > 0 && (
          <button
            className="link"
            onClick={() =>
              csv(
                [
                  [
                    'Organization',
                    'Invoice',
                    'Ticket',
                    'Revision',
                    'Source',
                    'Beneficiary',
                    'Contributor reference',
                    'Confirmed UTC',
                    'Test USD',
                    'State',
                    'Transfer reference',
                  ],
                  ...r.awards.map((a) => [
                    r.name,
                    a.invoice,
                    a.ticket,
                    a.revision,
                    a.source,
                    a.contributor ?? 'Studio owner',
                    a.beneficiary ?? '',
                    new Date(a.earned).toISOString(),
                    a.cents / 100,
                    a.status,
                    a.ref ?? '',
                  ]),
                ],
                'Webume-test-royalties',
              )
            }
          >
            <Download />
            Export royalties
          </button>
        )}
      </div>
      <p>
        Each funded, confirmed use earns the case author a $25 test royalty. Reviewers receive no
        share. Transactions here never move real money.
      </p>
      {!demo && !provider.connect && (
        <small>
          Owner royalties require a configured test destination. Contributors use their own verified
          test accounts.
        </small>
      )}
      {!r.awards.length && (
        <p className="notice">
          No funded cases have been confirmed yet. Practice activity from before the package began
          stays in the studio.
        </p>
      )}
      {r.awards.map((a) => (
        <article key={a.run} className="panel pad stack">
          <div className="line">
            <small>
              {a.invoice} · {a.ticket} · {date(a.earned)}
            </small>
            <Status value={a.status} />
          </div>
          <div className="line">
            <h3>
              {a.source} · v{a.revision}
              <small>
                {a.contributor
                  ? 'Contributor · ' + a.contributor + ' · ' + a.beneficiary?.slice(0, 8)
                  : 'Studio owner'}
              </small>
            </h3>
            <strong className="gold">{dollars(a.cents)}</strong>
          </div>
          {a.status === 'Ready' &&
            !r.operations.issues.length &&
            !r.paused &&
            (demo || (a.contributor ? contributorTransfers : provider.connect)) && (
              <Ask
                label={demo ? 'Simulate distribution' : 'Transfer in Stripe test mode'}
                button="Confirm test distribution"
                run={() => save({ type: 'distribute', id: a.run, confirm: true })}
              />
            )}
          {!demo && a.contributor && !contributorTransfers && (
            <small>Contributor test transfers are disabled.</small>
          )}
          {a.at && (
            <small>
              <Banknote size={18} /> {date(a.at)} · {a.ref}
            </small>
          )}
          {a.status === 'On hold' && (
            <small>Review payment and recipient checks before distribution.</small>
          )}
          {a.status === 'Review recovery' && (
            <small className="danger">
              Review the payment and its earlier transfer in the Launch desk. No new transfer is
              needed.
            </small>
          )}
        </article>
      ))}
    </section>
  )
}
export function Reports({ reports, select }: { reports: Report[]; select: (id: string) => void }) {
  const sum = (field: keyof Report['metrics']) => reports.reduce((n, r) => n + r.metrics[field], 0)
  return (
    <section className="stack">
      <div className="line">
        <h2>All organizations</h2>
        <button
          className="link"
          onClick={() =>
            csv(
              [
                [
                  'Organization',
                  'Test gross USD',
                  'Refunds USD',
                  'Royalty ready USD',
                  'Royalty distributed USD',
                  'On hold USD',
                  'Recovery review USD',
                  'Before other costs USD',
                  'Monthly recurring USD',
                  'Matches',
                  'Graded',
                  'Confirmed',
                ],
                ...reports.map((r) => [
                  r.name,
                  ...(
                    [
                      'gross',
                      'refunds',
                      'remaining',
                      'distributed',
                      'heldAmount',
                      'flagged',
                      'net',
                      'monthly',
                    ] as const
                  ).map((k) => r.metrics[k] / 100),
                  r.usage.matched,
                  r.usage.reviewed,
                  r.usage.confirmed,
                ]),
              ],
              'Webume-test-revenue',
            )
          }
        >
          <Download />
          Export financial report
        </button>
      </div>
      <div className="r-facts panel pad">
        {(
          [
            ['gross', 'Collected'],
            ['refunds', 'Refunded'],
            ['monthly', 'Monthly recurring'],
            ['net', 'Before other costs'],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <small>{label}</small>
            <b>{dollars(sum(key))}</b>
          </div>
        ))}
      </div>
      <div className="panel r-table">
        <div className="r-row r-head">
          <span>Organization</span>
          <span>Collected</span>
          <span>Refunds</span>
          <span>Royalties*</span>
          <span>Balance</span>
        </div>
        {reports.map((r) => (
          <button className="r-row" key={r.id} onClick={() => select(r.id)}>
            <b className="gold">{r.name}</b>
            {(
              [
                ['Collected', r.metrics.gross],
                ['Refunds', r.metrics.refunds],
                ['Royalties', r.metrics.distributed + r.metrics.remaining],
                ['Balance', r.metrics.net],
              ] as const
            ).map(([label, n]) => (
              <span key={label}>
                <small>{label}</small>
                {dollars(n)}
              </span>
            ))}
          </button>
        ))}
      </div>
      <small>
        * Royalties include distributed and ready amounts. The balance excludes processing, labor,
        taxes and other operating expenses. Monthly recurring revenue counts active, renewing Team
        packages only.
      </small>
      <div className="line">
        <h2>Invoice register</h2>
        <button
          className="link"
          onClick={() =>
            csv(
              [
                [
                  'Organization',
                  'Invoice',
                  'Plan',
                  'State',
                  'Issued UTC',
                  'Payment UTC',
                  'Term end UTC',
                  'USD',
                  'Refund USD',
                  'Uses',
                  'Allowance',
                  'System',
                ],
                ...reports.flatMap((r) =>
                  r.bills.map((b) => [
                    r.name,
                    b.number,
                    plans[b.plan].label,
                    b.state,
                    new Date(b.created).toISOString(),
                    b.paid ? new Date(b.paid).toISOString() : '',
                    b.until ? new Date(b.until).toISOString() : '',
                    b.cents / 100,
                    b.refunded / 100,
                    b.uses - b.remaining,
                    b.uses,
                    b.provider,
                  ]),
                ),
              ],
              'Webume-test-invoices',
            )
          }
        >
          <Download />
          Export invoices
        </button>
      </div>
      {reports.every((r) => !r.bills.length) && <small>No invoices yet.</small>}
      {reports.map((r) =>
        r.bills.map((b) => (
          <div className="line r-register" key={b.id}>
            <span>
              {b.number} · {r.name}
            </span>
            <small>
              {date(b.created)} · {b.state}
            </small>
            <b>{dollars(b.cents)}</b>
          </div>
        )),
      )}
    </section>
  )
}
