'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ShieldCheck, Check, RefreshCw, BookOpen } from 'lucide-react'
import { plans, type Plan } from '@/domain/billing'
import type { SalesInput, SalesAction, SalesView } from '@/domain/sales'
import { readSales } from '../plans/client'
import { Buyer } from '../plans/buyer'
import { dollars } from '../shared'
import { Lab, type Example } from './lab'

type Offer = Extract<SalesView, { kind: 'buyer' }>
type Path = Pick<SalesInput, 'mode' | 'code' | 'request' | 'buyer'>
const examplePath: Path = { mode: 'sample', buyer: 'tour' }
function go(id: string) {
  const node = document.getElementById(id)
  node?.focus({ preventScroll: true })
  node?.scrollIntoView?.({ block: 'start' })
}
function destination() {
  const q = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.slice(1))
  const offer = hash.get('offer'),
    request = q.get('request')
  if (offer !== null || request !== null) {
    if (
      (offer !== null && request !== null) ||
      hash.getAll('offer').length > 1 ||
      q.getAll('request').length > 1 ||
      !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(offer ?? request ?? '')
    )
      return
    return { mode: 'personal', code: offer ?? undefined, request: request ?? undefined } as Path
  }
  return q.get('mode') === 'sample' ? examplePath : ({ mode: 'personal' } as Path)
}
function Pricing({
  busy,
  v,
  demo,
  save,
  completed,
}: {
  busy: boolean
  v?: Offer
  demo: boolean
  save: (p: Plan) => void
  completed?: Example
}) {
  const [plan, select] = useState<Plan>('pilot')
  return (
    <section id="packages" className="dc-pricing" tabIndex={-1} aria-labelledby="prices-title">
      <div className="dc-title">
        <div>
          <div className="dc-caption">Team plans · USD</div>
          <h2 id="prices-title">
            Start with a <em>closed case.</em>
          </h2>
        </div>
        <p>
          Bring a past incident with a known outcome. Each match shares one approved clue and its
          limits. Unmatched cases use no allowance.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (v && !busy) save(plan)
        }}
      >
        <div role="group" className="dc-plans" aria-label="Choose a plan">
          {(['pilot', 'team'] as const).map((k) => {
            const p = plans[k]
            return (
              <button
                type="button"
                key={k}
                disabled={busy}
                aria-pressed={plan === k}
                onClick={() => select(k)}
              >
                <span className="dc-line">
                  <strong>{p.label}</strong>
                  <i>{plan === k && <Check />}</i>
                </span>
                <span className="dc-cost">
                  {dollars(p.cents)} <small>{p.recurring ? 'per month' : 'one time'}</small>
                </span>
                <b>
                  {p.uses} matches {p.recurring ? 'per month' : 'over 30 days'}
                </b>
                <small>
                  {p.recurring
                    ? 'Renews monthly until stopped. Unused matches expire.'
                    : 'Ends automatically after 30 days. No renewal.'}
                </small>
              </button>
            )
          })}
        </div>
        {v ? (
          <div className="dc-consent">
            <label className="check">
              <input key={String(completed) + plan} type="checkbox" required disabled={busy} />
              <span>
                {demo
                  ? 'Save a fictional plan and demo status in Sample.'
                  : 'Share my sign-in email (' +
                    v.email +
                    '), plan and ' +
                    (completed
                      ? completed + ' demo completion'
                      : 'selection without a completed demo') +
                    ' with ' +
                    v.host +
                    '.'}
                <small>
                  {demo ? 'This rehearsal uses an approved packaging case. ' : ''}No charge or
                  subscription starts here.
                </small>
              </span>
            </label>
            <button className="btn" disabled={busy}>
              Save {plans[plan].label} plan
            </button>
          </div>
        ) : (
          <div className="dc-consent">
            <p>
              Enrollment is by invitation. Open the demo link from your provider to save a request.
              You can try the full process with fictional details.
            </p>
            <a className="btn" href="/discover?mode=sample">
              Try sample onboarding
            </a>
          </div>
        )}
      </form>
    </section>
  )
}
export default function Discover() {
  const [path, setPath] = useState<Path>({ mode: 'personal' })
  const [person, set] = useState<Offer>()
  const [completed, complete] = useState<Example>()
  const [replay, show] = useState(false)
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const [sign, setSign] = useState('')
  const [busy, wait] = useState(true)
  const lock = useRef(false),
    version = useRef<number>(0)
  const read = useCallback(async (p: Path | undefined, cmd?: SalesAction) => {
    if (lock.current) return
    show(false)
    if (!p) {
      warn('This demo link is incomplete. Open the original invitation.')
      wait(false)
      return
    }
    setPath(p)
    if (!p.code && !p.request && !p.buyer) {
      wait(false)
      return
    }
    lock.current = true
    wait(true)
    warn('')
    say('')
    setSign('')
    try {
      const { res, data } = await readSales({
        ...p,
        cmd,
        version: cmd ? version.current : undefined,
      })
      if (res.status === 401) {
        const back =
          p.mode === 'sample'
            ? '/discover?mode=sample'
            : p.code
              ? '/discover#offer=' + p.code
              : '/discover?request=' + p.request
        setSign('/signin-with-chatgpt?return_to=' + encodeURIComponent(back))
        set(undefined)
        return
      }
      if (!res.ok || data.view.kind !== 'buyer') {
        if (!cmd || [403, 409].includes(res.status)) set(undefined)
        warn(
          data.message ??
            'This invitation is unavailable. Check your account or ask for a new link.',
        )
        return
      }
      const v = data.view
      version.current = data.version
      if (cmd?.type === 'withdraw') {
        set(undefined)
        complete(undefined)
        say('Request withdrawn. Contact details removed.')
        if (p.mode === 'personal') {
          history.replaceState(null, '', '/discover')
          setPath({ mode: 'personal' })
        } else set(v)
      } else {
        if (p.mode === 'personal' && v.lead) {
          setPath({ mode: 'personal', request: v.lead.id })
          history.replaceState(null, '', '/discover?request=' + v.lead.id)
        }
        set(v)
        if (cmd?.type === 'choose') say('Plan saved. Complete the request below.')
        if (cmd?.type === 'submit') say('Request sent. No money moved.')
      }
      if (cmd) window.scrollTo(0, 0)
    } catch {
      set(undefined)
      warn('We could not confirm the latest record. Refresh before trying again.')
    } finally {
      lock.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let live = true
    queueMicrotask(() => {
      if (live) void read(destination())
    })
    const reload = () => location.reload()
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) reload()
    }
    window.addEventListener('hashchange', reload)
    window.addEventListener('pageshow', restore)
    return () => {
      live = false
      window.removeEventListener('hashchange', reload)
      window.removeEventListener('pageshow', restore)
    }
  }, [read])
  const demo = path.mode === 'sample'
  const lead = person?.lead
  const send = (cmd: SalesAction) => void read(path, cmd)
  return (
    <div className="dc partner">
      <header>
        <div className="dc-wrap top">
          <a className="brand" href={'/discover?mode=' + path.mode}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="dc-menu">
            {!lead && (
              <>
                <button className="link dc-hide" onClick={() => go('example')}>
                  Case demo
                </button>
                <button className="link" onClick={() => go('packages')}>
                  Plans
                </button>
              </>
            )}
            <a className="btn ghost" href={demo ? '/plans?mode=sample&desk=owner' : '/plans'}>
              {demo ? 'Sales desk' : 'My requests'}
            </a>
          </div>
        </div>
      </header>
      <main aria-busy={busy}>
        <div className="dc-wrap" role="status">
          {notice && <p className="sale-note">{notice}</p>}
          {busy && <small className="dc-note">Checking your invitation…</small>}
        </div>
        {sign && (
          <div className="dc-wrap dc-note">
            <a className="btn" href={sign} target="_top">
              Sign in with ChatGPT
            </a>
            <p>Use the invited account to continue. Your demo choices stay private.</p>
          </div>
        )}
        {error && (
          <div className="dc-wrap dc-note" role="alert">
            {error}{' '}
            <button className="link" onClick={() => void read(destination())}>
              Refresh demo
            </button>{' '}
            <a className="link" href="/plans">
              Find saved requests
            </a>
          </div>
        )}
        {lead ? (
          <div className="sales dc-wrap p-main">
            <div className="line">
              <span className="dc-caption">
                {demo ? 'Sample · Fictional account' : 'Private request'}
              </span>
              <div className="actions">
                <button
                  className="link"
                  id="replay"
                  aria-expanded={replay}
                  disabled={busy}
                  onClick={() => show(!replay)}
                >
                  {replay ? 'Close demo' : 'Replay demo'}
                </button>
                <button className="link" disabled={busy} onClick={() => void read(path)}>
                  <RefreshCw /> Refresh request
                </button>
              </div>
            </div>
            {replay && (
              <Lab
                replay
                plans={() => {
                  show(false)
                  go('replay')
                }}
              />
            )}
            {lead.entry ? (
              <fieldset
                className="stack"
                disabled={busy}
                key={lead.id + lead.status + lead.updated}
              >
                <Buyer view={person} demo={demo} sandbox={false} send={send} />
              </fieldset>
            ) : (
              <a className="btn" href={'/plans?request=' + lead.id}>
                Open existing test request
              </a>
            )}
          </div>
        ) : (
          <>
            <section className="dc-hero">
              <div className="dc-wrap">
                <div className="dc-caption">
                  Webume for teams{demo ? ' · Sample' : person ? ' · ' + person.host : ''}
                </div>
                <h1>
                  Keep what your best people <em>notice.</em>
                </h1>
                <p>
                  A résumé says “managed inventory.” A Webume shows how a manager caught a double
                  count that looked like missing stock. Give your team a chance to spot it, too.
                </p>
                <div className="actions">
                  <button className="btn" onClick={() => go('example')}>
                    <BookOpen /> Try a case
                  </button>
                  <button className="link" onClick={() => go('packages')}>
                    Compare plans
                  </button>
                </div>
              </div>
            </section>
            <div className="dc-wrap">
              <Lab complete={complete} plans={() => go('packages')} />
              <div className="dc-boundary">
                <ShieldCheck />
                <div>
                  <b>Your team decides what can be shared.</b>
                  <p>
                    Professionals choose a story from their career. A reviewer checks the evidence.
                    A license sets who can see the clue, how often and for how long.
                  </p>
                </div>
              </div>
              <Pricing
                v={person}
                demo={demo}
                busy={busy}
                completed={completed}
                save={(plan) =>
                  send({ type: 'choose', plan, entry: completed ?? 'plans', confirm: true })
                }
              />
              <section className="dc-faq">
                <h2>Before you begin</h2>
                <div>
                  <details>
                    <summary>What happens after I save a plan?</summary>
                    <p>
                      Describe the process and your learning goal without confidential details. The
                      owner can ask for changes, decline, or approve a team and release invitations.
                      Return to My requests to check progress.
                    </p>
                  </details>
                  <details>
                    <summary>When would I pay?</summary>
                    <p>
                      Only after the team has joined, the owner has checked case coverage and you
                      complete a separate checkout. You can stop Team renewal at the end of a paid
                      term.
                    </p>
                  </details>
                  <details>
                    <summary>Can I use a case to make a live decision?</summary>
                    <p>
                      Use closed, redacted incidents for training. Compare the answer against the
                      actual record with an independent reviewer. A past clue cannot authorize a
                      live intervention.
                    </p>
                  </details>
                </div>
              </section>
            </div>
          </>
        )}
      </main>
      <div className="dc-wrap dc-foot">
        <span>Webume · Legacy Intelligence</span>
        <a href={'/?mode=' + path.mode}>Studio overview</a>
      </div>
    </div>
  )
}
