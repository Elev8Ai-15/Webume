'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, RefreshCw, Repeat2, ShieldCheck } from 'lucide-react'
import type { Mode } from '@/domain/studio'
import type { RenewalCommand, RenewalInput } from '@/domain/renewals'
import type { RenewalSnapshot } from '@/domain/renewals-store'
import { Workspace } from './workspace'

type Route = Pick<RenewalInput, 'mode' | 'org' | 'as'>
const path = (r: Route) =>
  '/renewals?mode=' +
  r.mode +
  (r.org ? '&org=' + encodeURIComponent(r.org) : '') +
  (r.as ? '&as=buyer' : '')
const messages: Record<RenewalCommand['type'], string> = {
  demo: 'Juniper Cartons is ready for a renewal review. All activity is fictional.',
  propose: 'Proposal saved for the selected customer. No email was sent.',
  accept: 'Proposal approved. Payment still requires a separate step.',
  decline: 'Your decision was saved. No payment was made.',
  withdraw: 'Proposal withdrawn. No payment was made.',
  invoice: 'Test invoice created. Review the amount before paying.',
  checkout: 'Simulated payment recorded. No money moved.',
  refresh: 'Check the latest payment and access status below.',
  stop: 'Monthly renewal stopped. Funded matches remain available through this term.',
}
export default function Renewals() {
  const [route, select] = useState<Route>({ mode: 'personal' })
  const [data, set] = useState<RenewalSnapshot>()
  const [busy, wait] = useState(true)
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const working = useRef(false)
  const feedback = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (error || notice) feedback.current?.focus()
  }, [error, notice])
  const load = useCallback(
    async (r: Route, cmd?: RenewalCommand, version?: number, returned = false) => {
      if (working.current) return
      working.current = true
      wait(true)
      warn('')
      say('')
      select(r)
      if (!cmd) set(undefined)
      try {
        const input = { ...r, cmd, version }
        let res = await fetch('/api/renewals', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'renewals' },
          body: JSON.stringify(input),
        })
        if (res.status === 401 && r.mode === 'sample' && process.env.NODE_ENV === 'development')
          res = (await import('./preview')).preview(input)
        const result = (await res.json()) as RenewalSnapshot & { message?: string }
        if (!res.ok) {
          set(undefined)
          warn(result.message ?? 'Reload to verify your latest terms.')
          return
        }
        const next = { ...r, org: result.team?.id }
        select(next)
        set(result)
        history.replaceState(null, '', path(next))
        if (result.checkout) {
          const url = new URL(result.checkout)
          if (url.origin !== 'https://checkout.stripe.com' || url.username || url.password)
            throw Error('Unexpected checkout')
          window.location.assign(url.href)
          return
        }
        if (returned)
          say('Back from checkout. Refresh the test payment to check whether it cleared.')
        else if (cmd) say(messages[cmd.type])
      } catch {
        set(undefined)
        warn('Could not confirm the latest renewal. Reload before trying again.')
      } finally {
        working.current = false
        wait(false)
      }
    },
    [],
  )
  useEffect(() => {
    const p = new URLSearchParams(location.search)
    const mode: Mode = p.get('mode') === 'sample' ? 'sample' : 'personal'
    let disposed = false
    queueMicrotask(() => {
      if (!disposed)
        void load(
          {
            mode,
            org: p.get('org') || undefined,
            as: p.get('as') === 'buyer' ? 'buyer' : undefined,
          },
          undefined,
          undefined,
          p.has('return'),
        )
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      disposed = true
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const { mode } = route
  const sample = mode === 'sample'
  const t = data?.team
  const base = '?mode=' + mode + (t ? '&org=' + encodeURIComponent(t.id) : '')
  const send = (cmd: RenewalCommand) =>
    void load(cmd.type === 'demo' ? { mode } : route, cmd, data?.version)
  const demoButton = (
    <button className="btn" onClick={() => send({ type: 'demo', confirm: true })}>
      Start renewal walkthrough <ArrowRight size={17} />
    </button>
  )
  return (
    <div className="partner rn">
      <header>
        <div className="wrap top">
          <a className="brand" href={'/?mode=' + mode}>
            <span aria-hidden className="p-logo" />
            Webume
          </a>
          <div className="actions">
            {t?.owner ? (
              <>
                <a className="link" href={'/retention' + base}>
                  Retention
                </a>
                <a className="link" href={'/revenue' + base}>
                  Revenue
                </a>
              </>
            ) : (
              <a
                className="link"
                href={
                  '/partners' +
                  base +
                  (sample && route.as && t?.sampleReader
                    ? '&as=' + encodeURIComponent(t.sampleReader)
                    : '')
                }
              >
                Organizations
              </a>
            )}
            <a className="btn ghost" href={path({ mode: sample ? 'personal' : 'sample' })}>
              {sample ? 'Personal' : 'Try sample'}
            </a>
            <button
              className="link"
              aria-label="Refresh renewals"
              disabled={busy}
              onClick={() => void load(route)}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line rn-head">
          <div>
            <div className="eyebrow">
              {sample ? 'Fictional customer' : 'Private workspace'} · Test mode
            </div>
            <h1>
              {t && !t.owner ? 'Your ' : 'Customer '}
              <em>renewals</em>
            </h1>
          </div>
          {data && t?.owner && data.teams.length > 0 && (
            <label>
              Organization
              <select
                value={t.id}
                disabled={busy}
                onChange={(e) => void load({ mode, org: e.target.value })}
              >
                {data.teams.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="rn-feedback" role={error ? 'alert' : 'status'} tabIndex={-1} ref={feedback}>
          {error || notice || (busy ? 'Checking terms…' : '')}
          {error && (
            <div className="actions">
              <button className="link" disabled={busy} onClick={() => void load(route)}>
                Reload renewals
              </button>
              <a className="link" href={path({ mode })}>
                Return to renewals
              </a>
            </div>
          )}
        </div>
        {data && (
          <fieldset disabled={busy} className="stack">
            {t ? (
              <Workspace
                key={t.id + '-' + data.version + '-' + t.owner}
                team={t}
                sample={sample}
                sandbox={data.sandbox}
                send={send}
                base={base}
                changeRole={() => void load({ mode, org: t.id, as: t.owner ? 'buyer' : undefined })}
              />
            ) : (
              <section className="rn-empty panel">
                <div className="stack">
                  <div className="eyebrow">
                    {sample ? 'Juniper Cartons · Pilot complete' : 'Owner desk'}
                  </div>
                  <h2>{sample ? 'Where should the pilot go next?' : 'Review your next term.'}</h2>
                  <p>
                    {sample
                      ? 'Two of three reviews confirmed a useful clue. Offer another Pilot or a monthly Team plan, then switch to the customer to review and pay the test invoice.'
                      : 'Paid Pilots appear here for review. Customers can open a proposal from their reader desk. Try the fictional walkthrough to see both sides.'}
                  </p>
                  <div className="actions">
                    {data.canDemo ? (
                      demoButton
                    ) : (
                      <a className="btn" href={'/revenue?mode=' + mode + '&setup=1'}>
                        Open customer setup
                      </a>
                    )}
                  </div>
                  <small>
                    {sample
                      ? data.canDemo
                        ? 'Creates one fictional customer with a completed $500 test Pilot.'
                        : 'The original sample case or a free customer slot is unavailable.'
                      : 'The site is owner-only. Personal proposals require separately authorized accounts.'}
                  </small>
                </div>
                <div className="rn-preview stack">
                  <Repeat2 />
                  <h3>One proposal at a time</h3>
                  <p>
                    The customer decides. Checkout opens after the current Pilot ends or runs out of
                    matches.
                  </p>
                  <small>Payment and case licensing are checked separately.</small>
                </div>
              </section>
            )}
            {t && data.canDemo && (
              <div className="rn-sample line">
                <p>Rehearse a completed Pilot with a fictional Juniper Cartons account.</p>
                {demoButton}
              </div>
            )}
            <small className="rn-foot">
              <ShieldCheck size={16} /> No real charges, emails or access invitations.{' '}
              {sample
                ? 'You play both roles in Sample.'
                : 'Only an assigned, signed-in reader can accept a proposal.'}
            </small>
          </fieldset>
        )}
      </main>
    </div>
  )
}
