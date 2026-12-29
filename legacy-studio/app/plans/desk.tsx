'use client'
import { useState, useCallback, useEffect, useRef } from 'react'
import { RefreshCw } from 'lucide-react'
import type { SalesSnapshot } from '@/domain/sales-store'
import type { SalesInput, SalesAction } from '@/domain/sales'
import { readSales } from './client'
import { Buyer } from './buyer'
import { Owner } from './owner'

type Path = Omit<SalesInput, 'cmd' | 'version'>
export type Send = (action: SalesAction) => void
const notices: Record<SalesAction['type'], string> = {
  startGuide: 'Fictional retail pilot prepared.',
  open: 'Campaign link saved. No email was sent.',
  close: 'Link closed. Saved requests are unchanged.',
  choose: 'Plan saved. Complete the short request below.',
  submit: 'Request submitted for review. No payment was taken.',
  approve: 'Organization and test invoice created. No charge or email was sent.',
  reply: 'Decision saved. The customer can read your note.',
  join: 'Reader invitation accepted.',
  withdraw: 'Your request was withdrawn and contact details removed.',
  checkout: 'Sample payment recorded. No money moved.',
  refresh: 'Payment status updated. Review the invoice below.',
  stop: 'Test renewal stopped. Review the term below.',
}
function readPath(): Path {
  const q = new URLSearchParams(location.search)
  const code = new URLSearchParams(location.hash.slice(1)).get('offer')
  const request = q.get('request')
  if (code || request)
    return { mode: 'personal', code: code || undefined, request: request || undefined }
  if (q.get('mode') === 'sample')
    return {
      mode: 'sample',
      buyer:
        q.get('desk') === 'owner' ? undefined : q.get('buyer') === 'retail' ? 'retail' : 'service',
    }
  return { mode: 'personal' }
}
export default function Plans() {
  const [path, route] = useState<Path>({ mode: 'personal' })
  const [snap, set] = useState<SalesSnapshot>()
  const [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [notice, say] = useState('')
  const working = useRef(false)
  const load = useCallback(async (where: Path, cmd?: SalesAction, version?: number) => {
    if (working.current) return
    working.current = true
    wait(true)
    warn('')
    say('')
    try {
      const { res, data } = await readSales({ ...where, cmd, version })
      if (!res.ok) {
        if (!cmd || [401, 403, 409].includes(res.status)) set(undefined)
        warn(data.message ?? 'Could not confirm this change. Refresh to check the latest records.')
        return
      }
      if (data.checkout) {
        const url = new URL(data.checkout)
        if (url.origin !== 'https://checkout.stripe.com' || url.username || url.password)
          throw Error('Unexpected checkout')
        location.assign(url.href)
        return
      }
      if (cmd?.type === 'withdraw' && where.mode === 'personal') {
        history.replaceState(null, '', '/plans')
        route({ mode: 'personal' })
        set(undefined)
        say(notices.withdraw)
        window.scrollTo(0, 0)
        return
      }
      let next = where
      const q = new URLSearchParams(location.search)
      if (where.code && data.view.kind === 'buyer' && data.view.lead)
        next = { mode: 'personal', request: data.view.lead.id }
      if (next.request) history.replaceState(null, '', '/plans?request=' + next.request)
      if (cmd) {
        if (
          cmd.type === 'refresh' &&
          data.view.kind === 'buyer' &&
          data.view.lead?.order?.state === 'Check failed'
        )
          warn('Payment could not be verified. This invoice is on hold.')
        else if (cmd.type === 'approve' && cmd.controlled)
          say(
            where.mode === 'sample'
              ? 'Sample team prepared. Continue in the payment rehearsal.'
              : 'Both invitations are on hold. Review them in Customer rollout. No email or payment was sent.',
          )
        else say(notices[cmd.type])
        window.scrollTo(0, 0)
      } else if (q.has('return'))
        say('Back from checkout. Refresh the test payment to confirm its status.')
      route(next)
      set(data)
    } catch {
      set(undefined)
      warn('Could not confirm the result. Refresh before trying again.')
    } finally {
      working.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void load(readPath())
    })
    const changed = () => location.reload()
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) changed()
    }
    window.addEventListener('hashchange', changed)
    window.addEventListener('pageshow', restore)
    return () => {
      cancelled = true
      window.removeEventListener('hashchange', changed)
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const demo = path.mode === 'sample'
  const send: Send = (cmd) => void load(path, cmd, snap?.version)
  const buyer = snap?.view.kind === 'buyer'
  return (
    <div className="partner sales">
      <header>
        <div className="wrap top">
          <a href={'/?mode=' + path.mode} className="brand">
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            {demo && (
              <a
                className="link"
                href={buyer ? '/plans?mode=sample&desk=owner' : '/plans?mode=sample'}
              >
                {buyer ? 'Sales desk' : 'Customer view'}
              </a>
            )}
            {!demo && buyer && (
              <a className="link" href="/plans">
                My requests
              </a>
            )}
            {!buyer && (
              <a className="link" href={demo ? '/plans' : '/plans?mode=sample'}>
                {demo ? 'Personal' : 'Try sample'}
              </a>
            )}
            <button
              className="link"
              disabled={busy}
              onClick={() => void load(readPath())}
              aria-label="Refresh plans"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        {demo && (
          <div className="line sale-roles">
            <small>Sample · Fictional accounts and payments</small>
            <div className="actions">
              {(['service', 'retail'] as const).map((key) => (
                <a
                  key={key}
                  aria-current={path.buyer === key ? 'page' : undefined}
                  href={'/plans?mode=sample&buyer=' + key}
                >
                  {key === 'retail' ? 'Alex · Retail' : 'Morgan · Service'}
                </a>
              ))}
              <a href="/plans?mode=sample&desk=owner" aria-current={!buyer ? 'page' : undefined}>
                Owner
              </a>
            </div>
          </div>
        )}
        {notice && (
          <div className="sale-note" role="status">
            {notice}
            {!snap && (
              <a className="link" href="/plans">
                Back to my requests
              </a>
            )}
          </div>
        )}
        {error && (
          <div className="error" role="alert">
            {error}{' '}
            <button className="link" onClick={() => void load(readPath())}>
              Reload plans
            </button>{' '}
            <a className="link" href="/plans">
              Requests
            </a>
          </div>
        )}
        {busy && !snap && <p>Loading plans…</p>}
        {snap && (
          <fieldset disabled={busy} key={snap.version} className="stack">
            {snap.view.kind === 'owner' ? (
              <Owner
                readiness={snap.readiness}
                view={snap.view}
                mine={snap.mine}
                demo={demo}
                send={send}
              />
            ) : (
              <Buyer view={snap.view} demo={demo} sandbox={snap.sandbox} send={send} />
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
