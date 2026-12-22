'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw, ClipboardCheck, BookOpenCheck, ShieldCheck } from 'lucide-react'
import type { Action } from '@/domain/partners'
import type { Snapshot } from '@/domain/partner-store'
import type { SalesSnapshot } from '@/domain/sales-store'
import type { Mode } from '@/domain/studio'
import { readDesk, type Options } from '../partners/client'
import { readSales } from '../plans/client'
import { Steps } from './steps'

function path(opts: Options) {
  const q = new URLSearchParams({ mode: opts.mode })
  if (opts.orgId) q.set('org', opts.orgId)
  if (opts.mode === 'sample' && opts.as) q.set('as', opts.as)
  return '?' + q
}
function locationOptions(): Options {
  const q = new URLSearchParams(location.search)
  const mode = q.get('mode') === 'sample' ? 'sample' : 'personal'
  const orgId = q.get('org') || undefined
  return { mode, orgId, as: mode === 'sample' && orgId ? q.get('as') || undefined : undefined }
}
function Start({ sales, mode, start }: { sales: SalesSnapshot; mode: Mode; start: () => void }) {
  if (sales.view.kind !== 'owner') return null
  const { rows } = sales.view
  const demo = mode === 'sample'
  const alex = rows.find((r) => r.email === 'retail@example.org')
  const approved = rows.filter((r) => r.order)
  return (
    <>
      <div className="fm-intro">
        <section>
          <div className="eyebrow">{demo ? 'Fictional retail pilot' : 'Customer activation'}</div>
          <h1>
            Your first <em>match</em>
          </h1>
          <p>
            {demo
              ? 'The closing count is off again. Can a lesson from another store help explain why? Take turns as the owner, reviewer and reader to find out.'
              : 'Choose an approved customer. Review one case, license it for a closed ticket and compare both answers with the actual outcome.'}
          </p>
          {demo && !alex && (
            <>
              <button className="btn" onClick={start}>
                Start retail walkthrough
              </button>
              <small>
                Creates a fictional Willow Retail request and a simulated $500 Pilot payment. No
                email or real charge.
              </small>
            </>
          )}
          {demo &&
            alex &&
            (alex.order ? (
              <a className="btn" href={'/activate' + path({ mode, orgId: alex.order.org })}>
                Continue {alex.company}
              </a>
            ) : (
              <a
                className="btn"
                href={
                  alex.status === 'Requested'
                    ? '/plans?mode=sample&desk=owner'
                    : '/plans?mode=sample&buyer=retail'
                }
              >
                Open Alex’s saved request
              </a>
            ))}
          {!demo && (
            <a className="btn" href="/plans">
              Open Sales desk
            </a>
          )}
        </section>
        <aside className="stack">
          <h2>What you’ll check</h2>
          <div>
            <ShieldCheck />
            <p>
              <b>Permission</b> A qualified reviewer checks the evidence. The owner sets a license
              limit.
            </p>
          </div>
          <div>
            <ClipboardCheck />
            <p>
              <b>Judgment</b> A reader records a usual answer before seeing a clue.
            </p>
          </div>
          <div>
            <BookOpenCheck />
            <p>
              <b>Outcome</b> Compare the answers with the closed record and prepare a private
              report.
            </p>
          </div>
        </aside>
      </div>
      <section className="stack">
        <div className="line">
          <h2>Approved customers</h2>
          <a className="link" href={'/plans?mode=' + mode + '&desk=owner'}>
            Sales desk
          </a>
        </div>
        {!approved.length && (
          <p>
            No approved requests yet.{' '}
            {demo
              ? 'Start the walkthrough or try the customer plans.'
              : 'Review a customer request in Sales to begin.'}
          </p>
        )}
        {approved.map((r) => (
          <div className="panel pad line" key={r.id}>
            <div>
              <h3>{r.company}</h3>
              <small>
                {r.scope} · {r.order!.state} · {r.order!.remaining} matches left
              </small>
            </div>
            <a className="btn ghost" href={'/activate' + path({ mode, orgId: r.order!.org })}>
              Open {r.company}
            </a>
          </div>
        ))}
        {!demo && (
          <p>
            Joining as a reader or reviewer? Open your{' '}
            <a className="link" href="/partners?mode=personal">
              Organization desk
            </a>{' '}
            and select First match guide.
          </p>
        )}
      </section>
    </>
  )
}

export default function Activation() {
  const [opts, route] = useState<Options>({ mode: 'personal' })
  const [snap, set] = useState<Snapshot>()
  const [sales, list] = useState<SalesSnapshot>()
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const [busy, wait] = useState(true)
  const working = useRef(false)
  const load = useCallback(async (where: Options, cmd?: Action | 'start', version?: number) => {
    if (working.current) return
    working.current = true
    wait(true)
    warn('')
    say('')
    let next = where
    try {
      if (!where.orgId) {
        const { res, data } = await readSales({
          mode: where.mode,
          ...(cmd === 'start'
            ? { cmd: { type: 'startGuide' as const, confirm: true as const }, version }
            : {}),
        })
        if (!res.ok || data.view.kind !== 'owner') {
          list(undefined)
          warn(data.message ?? 'Unable to confirm the saved customer list. Refresh to check.')
          return
        }
        if (cmd !== 'start') {
          set(undefined)
          list(data)
          route(where)
          return
        }
        const orgId = data.view.rows.find((r) => r.email === 'retail@example.org')?.order?.org
        if (!orgId) throw Error('No sample order')
        next = { mode: 'sample', orgId }
      }
      const { res, data } = await readDesk(next, cmd === 'start' ? undefined : cmd, version)
      if (!res.ok || !data.view || data.view.id !== next.orgId) {
        if (
          !cmd ||
          cmd === 'start' ||
          res.status !== 400 ||
          /unavailable|access ended|refresh|not active/i.test(data.message)
        )
          set(undefined)
        warn(data.message || 'This organization could not be loaded. Refresh to check your access.')
        return
      }
      list(undefined)
      route(next)
      set(data)
      if (cmd === 'start') say('Willow Retail is ready. Its $500 payment is simulated.')
      else if (cmd?.type === 'decide')
        say(
          cmd.accept
            ? 'Case approved. The owner can now issue a license.'
            : 'Case returned. The owner can review your feedback.',
        )
      else if (cmd?.type === 'grade')
        say(
          cmd.accept
            ? 'Outcome saved. The reviewer confirmed a material clue.'
            : 'Outcome saved. No test credit was awarded.',
        )
      else if (cmd?.type === 'answer') say('Answer locked for independent grading.')
      else if (cmd?.type === 'issue') say('License activated for this team.')
      else if (cmd?.type === 'request') say('Review assigned. No email was sent.')
      history.replaceState(null, '', '/activate' + path(next))
      if (cmd || next.mode === 'sample') window.scrollTo(0, 0)
    } catch {
      set(undefined)
      list(undefined)
      warn('Could not confirm this step. Refresh to check the saved result before continuing.')
    } finally {
      working.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let disposed = false
    queueMicrotask(() => {
      if (!disposed) void load(locationOptions())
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
  const demo = opts.mode === 'sample'
  const v = snap?.view
  const reload = () => void load(locationOptions())
  return (
    <div className="partner fm">
      <header>
        <div className="wrap top">
          <a href={'/?mode=' + opts.mode} className="brand">
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            {v ? (
              <a className="link" href={'/partners' + path(opts)}>
                Organization desk
              </a>
            ) : (
              <a className="link" href={'/activate?mode=' + (demo ? 'personal' : 'sample')}>
                {demo ? 'Personal' : 'Try sample'}
              </a>
            )}
            <button className="link" aria-label="Refresh guide" onClick={reload} disabled={busy}>
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        {error && (
          <div role="alert" className="error">
            {error}{' '}
            <button disabled={busy} className="link" onClick={reload}>
              Reload guide
            </button>{' '}
            <a href="/activate?mode=sample" className="link">
              Sample guide
            </a>{' '}
            <a className="link" href="/plans">
              My requests
            </a>
          </div>
        )}
        {busy && <p role="status">Checking saved progress…</p>}
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        <fieldset disabled={busy} className="stack" key={[v?.id, opts.as, snap?.version].join('-')}>
          {sales && (
            <Start
              sales={sales}
              mode={opts.mode}
              start={() => void load(opts, 'start', sales.version)}
            />
          )}
          {snap && v && (
            <>
              <div className="line fm-head">
                <div>
                  <div className="eyebrow">
                    {demo ? 'Fictional pilot' : 'Private pilot'} · {v.role}
                  </div>
                  <h1>{v.name}</h1>
                </div>
                <div className="actions">
                  {v.usage && (
                    <small>
                      {v.usage.remaining} of {v.usage.uses} package uses left
                    </small>
                  )}
                  {v.role === 'owner' && (
                    <a className="link" href={'/plans?mode=' + opts.mode + '&desk=owner'}>
                      Sales desk
                    </a>
                  )}
                  {demo && opts.as && (
                    <button className="link" onClick={() => void load({ ...opts, as: undefined })}>
                      Owner view
                    </button>
                  )}
                </div>
              </div>
              <Steps
                view={v}
                demo={demo}
                options={opts}
                save={(a) => void load(opts, a, snap.version)}
                change={(as) => void load({ ...opts, as })}
                reload={reload}
              />
            </>
          )}
        </fieldset>
      </main>
    </div>
  )
}
