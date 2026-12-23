'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import {
  CircleDollarSign,
  RefreshCw,
  Building2,
  Activity,
  Layers3,
  Wallet,
  ReceiptText,
} from 'lucide-react'
import type { Mode } from '@/domain/studio'
import { plans, type BillingCommand, type Report } from '@/domain/billing'
import type { Statement } from '@/domain/revenue-store'
import { dollars, Invoices, Awards, Reports, Offers } from './details'
import { StartCustomer, Progress, Operations } from './operations'
import { date } from '../shared'
import { Status } from '../partners/forms'
type Section = 'Overview' | 'Invoices' | 'Royalties' | 'Reports' | 'Checks'
const tabs: Section[] = ['Overview', 'Invoices', 'Royalties', 'Checks', 'Reports']
const notices: Record<BillingCommand['type'], string> = {
  onboard: 'Customer and test invoice saved. No charge or email was sent.',
  resume: 'Renewal resumed for the next term.',
  dispute: 'Sample dispute status updated. Review affected royalties.',
  recipient: 'Destination checked. See Contributor readiness.',
  reconcile: 'Payment checks finished. Review any exceptions below.',
  automatic: 'Automatic check preference saved.',
  practice: 'Fictional pilot recorded. Two of three uses earned a test royalty.',
  invoice: 'Test invoice saved. Nothing was sent.',
  void: 'Invoice voided.',
  collect: 'Simulated payment recorded.',
  refund: 'Refund recorded. Review affected royalties.',
  stop: 'Renewal stopped.',
  renew: 'New term recorded.',
  sync: 'Stripe test status refreshed.',
  checkout: 'Opening Stripe test checkout…',
  distribute: 'Test distribution status updated.',
}
function Summary({ r, tab }: { r: Report; tab: (value: Section) => void }) {
  const m = r.metrics,
    b = r.bills.find((b) => b.state !== 'Void')
  const items = [
    { name: 'Collected', value: m.gross, icon: Wallet, tab: 'Invoices' },
    { name: 'Awaiting payment', value: m.pending, icon: ReceiptText, tab: 'Invoices' },
    { name: 'Royalties ready', value: m.remaining, icon: Layers3, tab: 'Royalties' },
    { name: 'Before other costs', value: m.net, icon: Activity, tab: 'Reports' },
  ] as const
  return (
    <>
      <div className="r-metrics panel">
        {items.map((i) => (
          <button key={i.name} onClick={() => tab(i.tab)}>
            <small>
              <i.icon size={17} />
              {i.name}
            </small>
            <strong>{dollars(i.value)}</strong>
          </button>
        ))}
      </div>
      {b && (
        <div className="r-layout">
          <article className="panel pad stack">
            <div className="line">
              <h2>{plans[b.plan].label} package</h2>
              <Status value={b.state} />
            </div>
            <div className="line">
              <span>{b.number}</span>
              <b>
                {dollars(b.cents)} {b.plan === 'team' ? 'monthly' : 'once'}
              </b>
            </div>
            {b.paid ? (
              <>
                <div
                  className="r-segments"
                  role="img"
                  aria-label={b.uses - b.remaining + ' matches used of ' + b.uses}
                >
                  {Array.from({ length: b.uses }, (_, i) => (
                    <i key={i} className={i < b.uses - b.remaining ? 'filled' : ''} />
                  ))}
                </div>
                <div className="line">
                  <span>
                    {b.uses - b.remaining} of {b.uses} matches used
                  </span>
                  <small>{b.until ? 'Term ends ' + date(b.until) + ' UTC' : ''}</small>
                </div>
              </>
            ) : (
              <p>Payment must be confirmed before this package applies.</p>
            )}
            <small>
              {r.usage.matched} funded matches · {r.usage.reviewed} reviewed · {r.usage.confirmed}{' '}
              confirmed across all terms
            </small>
            <button className="link" onClick={() => tab('Invoices')}>
              Manage invoices
            </button>
          </article>
          <article className="panel pad stack">
            <div className="line">
              <h2>Payment breakdown</h2>
              <CircleDollarSign className="gold" />
            </div>
            {(
              [
                ['Collected', m.gross],
                ['Refunds', -m.refunds],
                ['Distributed', -m.distributed],
                ['Ready to distribute', -m.remaining],
              ] as const
            ).map(([label, n]) => (
              <div className="line" key={label}>
                <span>{label}</span>
                <b>{dollars(n)}</b>
              </div>
            ))}
            <div className="line r-total">
              <b>Before other costs</b>
              <strong>{dollars(m.net)}</strong>
            </div>
            <small>Excludes fees, labor, taxes and other expenses.</small>
          </article>
        </div>
      )}
    </>
  )
}
export default function Dashboard() {
  const [snap, set] = useState<Statement>(),
    [mode, choose] = useState<Mode>('personal'),
    [id, pick] = useState(''),
    [section, tab] = useState<Section>('Overview')
  const [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [note, say] = useState('')
  const [starting, start] = useState(false)
  const inflight = useRef(false)
  const load = useCallback(
    async (m: Mode, org?: string, cmd?: BillingCommand, version?: number) => {
      if (inflight.current) return
      inflight.current = true
      wait(true)
      warn('')
      say('')
      try {
        const background = cmd?.type === 'reconcile' && cmd.dueOnly
        const input = { mode: m, orgId: cmd ? org : undefined, cmd, version }
        let res = await fetch('/api/revenue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'revenue' },
          body: JSON.stringify(input),
        })
        if (res.status === 401 && m === 'sample' && process.env.NODE_ENV === 'development') {
          const { preview } = await import('./preview')
          res = preview(input)
        }
        const data = (await res.json()) as Statement & { message?: string }
        if (!res.ok) {
          if (!cmd || res.status === 409 || res.status === 401 || res.status === 403) set(undefined)
          warn(data.message || 'Could not verify this change. Refresh before retrying.')
          return
        }
        set(data)
        const current =
          data.selected ?? data.reports.find((r) => r.id === org)?.id ?? data.reports[0]?.id ?? ''
        pick(current)
        if (cmd) {
          if (!background) say(notices[cmd.type])
          if (cmd.type === 'onboard') {
            start(false)
            tab('Overview')
            history.replaceState(
              null,
              '',
              '/revenue?mode=' + m + '&org=' + encodeURIComponent(current),
            )
          }
          if (cmd.type === 'invoice') tab('Invoices')
          if (cmd.type === 'distribute') {
            const award = data.reports
              .find((row) => row.id === current)
              ?.awards.find((a) => a.run === cmd.id)
            if (award?.status !== 'Distributed') {
              say('Transfer held. Review payment and destination status below.')
              tab('Checks')
            }
          }
          if (cmd.type === 'practice') {
            tab('Overview')
            history.replaceState(
              null,
              '',
              '/revenue?mode=sample&org=' + encodeURIComponent(current),
            )
          }
          if (data.checkout && new URL(data.checkout).origin === 'https://checkout.stripe.com')
            window.location.assign(data.checkout)
          if (!background) window.scrollTo(0, 0)
        } else if (new URL(location.href).searchParams.has('return')) {
          tab('Invoices')
          say('Refresh Stripe status to check the payment. The return link cannot confirm it.')
        }
      } catch {
        warn('Could not confirm the latest records. Refresh before retrying.')
      } finally {
        inflight.current = false
        wait(false)
      }
    },
    [],
  )
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      const p = new URL(location.href).searchParams
      const m = p.get('mode') === 'sample' ? 'sample' : 'personal'
      choose(m)
      start(p.get('setup') === '1')
      if (p.get('tab') === 'reports') tab('Reports')
      if (p.get('tab') === 'royalties') tab('Royalties')
      void load(m, p.get('org') || undefined)
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      cancelled = true
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const demo = mode === 'sample',
    r = snap?.reports.find((r) => r.id === id)
  const automatic = !!r?.operations.automatic && (demo || !!snap?.provider.checkout)
  useEffect(() => {
    if (!automatic || starting || busy || error || !snap || !r) return
    const tick = () => {
      if (document.visibilityState === 'hidden' || inflight.current) return
      if (r.operations.outstanding > 0)
        void load(mode, id, { type: 'reconcile', dueOnly: true }, snap.version)
      else void load(mode, id)
    }
    const timer = window.setTimeout(tick, r.operations.outstanding ? 450 : 15 * 60000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [automatic, starting, busy, error, snap, r, mode, id, load])
  const save = (cmd: BillingCommand) =>
    void load(
      mode,
      cmd.type === 'practice' || cmd.type === 'onboard' ? undefined : id,
      cmd,
      snap?.version,
    )
  const change = (org: string) => {
    start(false)
    pick(org)
    tab('Overview')
    say('')
    warn('')
    history.replaceState(null, '', '/revenue?mode=' + mode + '&org=' + encodeURIComponent(org))
  }
  const home = '/?mode=' + mode
  const desk = '/partners?mode=' + mode + (r ? '&org=' + r.id : '')
  return (
    <div className="partner revenue">
      <header>
        <div className="wrap top">
          <a className="brand" href={home}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={'/launch?mode=' + mode + (r ? '&org=' + r.id : '')}>
              Launch desk
            </a>
            <a className="link" href={'/plans?mode=' + mode + '&desk=owner'}>
              Sales desk
            </a>
            <a href={home} className="link">
              Studio
            </a>
            <a href={'/revenue?mode=' + (demo ? 'personal' : 'sample')} className="btn ghost">
              {demo ? 'Personal' : 'Try sample'}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line p-head">
          <div>
            <div className="eyebrow">{demo ? 'Fictional pilot' : 'Private workspace'} · USD</div>
            <h1>
              Revenue <em>desk</em>
            </h1>
          </div>
          <div className="actions">
            {r && (
              <a
                className="link"
                href={
                  '/marketplace?mode=' +
                  mode +
                  '&org=' +
                  r.id +
                  (demo ? '&as=owner' : '') +
                  '#access'
                }
              >
                Marketplace requests
              </a>
            )}
            {r && (
              <a className="link" href={'/access?mode=' + mode + '&org=' + r.id}>
                Pilot access
              </a>
            )}
            <a className="link" href={'/retention?mode=' + mode + (r ? '&org=' + r.id : '')}>
              Customer retention
            </a>
            {r && (
              <a
                className="link"
                href={'/renewals?mode=' + mode + '&org=' + encodeURIComponent(r.id)}
              >
                Renewals
              </a>
            )}
            <a className="link" href={desk}>
              <Building2 />
              Organization desk
            </a>
            {r && (
              <label>
                <select
                  aria-label="Billing organization"
                  value={id}
                  disabled={busy}
                  onChange={(e) => change(e.target.value)}
                >
                  {snap?.reports.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="link"
              disabled={busy}
              onClick={() => void load(mode, id)}
              aria-label="Refresh revenue"
            >
              <RefreshCw />
            </button>
          </div>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
            <button className="link" onClick={() => void load(mode, id)}>
              Reload revenue
            </button>
          </div>
        )}
        {busy && !snap && <p>Loading records…</p>}
        {snap && (
          <fieldset disabled={busy} className="stack" key={id + '-' + snap.version}>
            <div className="p-tour">
              <div>
                <b className="gold">
                  {demo
                    ? 'Simulated transactions'
                    : snap.provider.checkout
                      ? 'Stripe test mode'
                      : 'Stripe test mode · disconnected'}
                </b>
                <p>
                  {demo
                    ? 'Use a fictional team to follow one payment through to the author’s royalties.'
                    : snap.provider.checkout
                      ? 'Use test payment details only. Check Stripe status after Checkout and before using a package.'
                      : 'Create test invoices here. Try payments and distributions in Sample. No real transactions are enabled.'}
                </p>
              </div>
              {!starting && (
                <button className="btn ghost" onClick={() => start(true)}>
                  New customer
                </button>
              )}
              {!starting && demo && !snap.reports.some((r) => r.id === 'demo-coast') && (
                <button className="btn" onClick={() => save({ type: 'practice' })}>
                  Run sample pilot
                </button>
              )}
            </div>
            {note && (
              <div className="r-note" role="status">
                {note}
              </div>
            )}
            {starting ? (
              <StartCustomer
                reports={snap.reports}
                save={save}
                demo={demo}
                cancel={() => {
                  start(false)
                  history.replaceState(
                    null,
                    '',
                    '/revenue?mode=' + mode + (id ? '&org=' + encodeURIComponent(id) : ''),
                  )
                }}
              />
            ) : !r ? (
              <section className="panel pad stack">
                <h2>Start with an organization</h2>
                <p>
                  Each package belongs to one customer. Create the customer first, then return here
                  to prepare an invoice.
                </p>
                <a href={desk} className="btn">
                  Create an organization
                </a>
              </section>
            ) : (
              <>
                <div className="p-tabs" role="group" aria-label="Revenue sections">
                  {tabs.map((name) => (
                    <button
                      key={name}
                      aria-pressed={section === name}
                      onClick={() => {
                        tab(name)
                        say('')
                        warn('')
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                {r.paused && (
                  <small>Organization paused. New matches and distributions are blocked.</small>
                )}
                {(r.metrics.flagged > 0 ||
                  r.metrics.heldAmount > 0 ||
                  r.bills.some((b) => b.disputed)) && (
                  <div className="notice line">
                    <span>
                      Payment review · {dollars(r.metrics.heldAmount)} held ·{' '}
                      {dollars(r.metrics.flagged)} to reconcile
                    </span>
                    <button className="link" onClick={() => tab('Royalties')}>
                      Review royalties
                    </button>
                  </div>
                )}
                {(r.operations.issues.length > 0 || r.operations.failed > 0) && (
                  <div className="notice line">
                    <span>
                      Billing needs review. Check payment or royalty records before continuing.
                    </span>
                    <button className="link" onClick={() => tab('Checks')}>
                      Review checks
                    </button>
                  </div>
                )}
                {section === 'Checks' ? (
                  <Operations
                    report={r}
                    demo={demo}
                    provider={snap.provider}
                    desk={desk}
                    save={save}
                    invoices={() => tab('Invoices')}
                    royalties={() => tab('Royalties')}
                  />
                ) : section === 'Overview' ? (
                  <>
                    <Summary r={r} tab={tab} />
                    <Progress report={r} desk={desk} invoices={() => tab('Invoices')} />
                    <Offers report={r} save={save} demo={demo} provider={snap.provider} />
                  </>
                ) : section === 'Invoices' ? (
                  <Invoices report={r} save={save} demo={demo} provider={snap.provider} />
                ) : section === 'Royalties' ? (
                  <Awards
                    contributorTransfers={snap.contributorTransfers}
                    report={r}
                    save={save}
                    demo={demo}
                    provider={snap.provider}
                  />
                ) : (
                  <Reports reports={snap.reports} select={change} />
                )}
              </>
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
