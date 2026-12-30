'use client'
import { useState, useEffect } from 'react'
import { LockKeyhole, ShieldCheck, BookOpen, Link2, X } from 'lucide-react'
import { pastedPath, type Shared } from '@/domain/profile-links'
import Explore from './explore'
import Reading from './reader-activity'
export const expiry = (n: number) =>
  new Date(n).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
const logo = (
  <span className="brand">
    <span aria-hidden className="webume-logo" />
    Webume
  </span>
)
export function Framing({ error }: { error: string }) {
  return (
    <main className="cg-width cg-wait">
      {logo}
      {error ? (
        <>
          <h1>Profile unavailable</h1>
          <p role="alert">{error}</p>
          <button className="btn ghost" onClick={() => location.reload()}>
            Try again
          </button>
        </>
      ) : (
        <p role="status" aria-busy="true">
          Checking profile access…
        </p>
      )}
    </main>
  )
}

export type ViewerLink = { path: string } | { token: string }
type Preview = Pick<Shared, 'copy' | 'concierge'>
type EntryProps = {
  path?: string
  preview?: Preview
  back?: () => void
  switchAccount?: string
  signIn?: string
}
function Shell({ children, back }: { children: React.ReactNode; back?: () => void }) {
  return (
    <main className="gate">
      <div className="cg-width cg-bar">
        {logo}
        {back ? (
          <button className="link" onClick={back}>
            Back to preview
          </button>
        ) : (
          <span className="cg-status">
            <LockKeyhole size={16} />
            Employer access
          </span>
        )}
      </div>
      <div className="gate-scene">
        <section className="cg-width">{children}</section>
      </div>
    </main>
  )
}
export function Invitation({ path, preview, back, switchAccount, signIn }: EntryProps) {
  const [open, enter] = useState(false)
  const [raw, write] = useState('')
  const [invalid, mark] = useState(false)
  function close() {
    enter(false)
    window.scrollTo(0, 0)
  }
  if (open && preview)
    return (
      <main className="cg">
        <div className="cg-width cg-bar">
          {logo}
          <span className="cg-status">Employer preview</span>
          <button className="link" onClick={close}>
            <X size={16} />
            Close profile
          </button>
        </div>
        <Explore copy={preview.copy} concierge={preview.concierge} />
      </main>
    )
  const destination = raw ? pastedPath(raw, location.origin) : null
  if (open && path)
    return <Receiver key={path} link={{ path }} close={close} switchAccount={switchAccount} />
  return (
    <Shell back={back}>
      <div className="gate-card">
        <div className="cg-eyebrow">
          {preview ? 'Preview only' : path ? 'Private invitation' : 'Employer access'}
        </div>
        <h1>
          {path || preview ? (
            <>
              Explore a career <em>in depth.</em>
            </>
          ) : (
            <>
              Open a <em>Webume.</em>
            </>
          )}
        </h1>
        {path || preview ? (
          <>
            <p>
              Follow the candidate’s timeline, explore skills across roles and see the work behind
              their experience.
            </p>
            <div className="gate-rule">
              <ShieldCheck size={21} />
              <span>
                {preview
                  ? 'This preview uses your selection. It creates no link and sends no invitation.'
                  : 'Only the invited account and the candidate can view this profile. Private interviews and studio records stay separate.'}
              </span>
            </div>
            <div className="actions">
              {signIn ? (
                <a className="btn" target="_top" href={signIn}>
                  Sign in with ChatGPT
                </a>
              ) : (
                <button
                  className="btn"
                  onClick={() => {
                    enter(true)
                    window.scrollTo(0, 0)
                  }}
                >
                  <BookOpen />
                  Open profile
                </button>
              )}
              {switchAccount && (
                <a className="link" target="_top" href={switchAccount}>
                  Switch account
                </a>
              )}
            </div>
            {!preview && (
              <small>
                Use the account named in your invitation. You can close the profile at any time.
              </small>
            )}
          </>
        ) : (
          <>
            <p>
              Paste the complete invitation link the candidate shared with you. Each profile opens
              for its intended account only.
            </p>
            <form
              action={destination ? '/p/' + destination : undefined}
              method="get"
              onSubmit={(e) => {
                if (!destination) {
                  e.preventDefault()
                  mark(true)
                }
              }}
            >
              <label>
                Invitation link
                <input
                  autoComplete="off"
                  spellCheck={false}
                  type="text"
                  maxLength={512}
                  required
                  value={raw}
                  placeholder="Paste your Webume link"
                  onChange={(e) => {
                    write(e.target.value)
                    mark(false)
                  }}
                />
              </label>
              {invalid && (
                <small role="alert">
                  Use a complete /p/ link from this site. For an older invitation, open the original
                  link directly.
                </small>
              )}
              <button className="btn" disabled={!raw.trim()}>
                <Link2 />
                Continue
              </button>
            </form>
          </>
        )}
      </div>
    </Shell>
  )
}
const unavailable = 'This link is unavailable. Check the invited account or ask for a new link.'
async function access<T>(link: ViewerLink, action: 'open' | 'check', signal: AbortSignal) {
  const res = await fetch('/api/reader', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'X-Webume-Action': 'reader', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...link }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  })
  if (!res.ok)
    throw Error(
      res.status === 404 || res.status === 401 || res.status === 400
        ? unavailable
        : 'Access could not be verified. Reload to check the link.',
    )
  return (await res.json()) as T
}
export function Receiver({
  link,
  close,
  switchAccount,
}: {
  link: ViewerLink
  close: () => void
  switchAccount?: string
}) {
  const [viewer, show] = useState<Shared>(),
    [error, warn] = useState('')
  const [attempt, retry] = useState(0)
  const key = 'path' in link ? link.path : link.token
  const legacy = 'token' in link
  useEffect(() => {
    if (error) return
    let pending: AbortController | undefined,
      poll: number | undefined,
      expiryTimer: number | undefined
    function stop() {
      pending?.abort()
      window.clearTimeout(poll)
      window.clearTimeout(expiryTimer)
    }
    function reset() {
      stop()
      show(undefined)
    }
    async function read() {
      pending?.abort()
      const controller = new AbortController()
      pending = controller
      try {
        const result = await access<Shared>(
          legacy ? { token: key } : { path: key },
          'open',
          controller.signal,
        )
        if (controller.signal.aborted) return
        const ttl = result.expires - Date.now()
        if (ttl <= 0) throw Error(unavailable)
        window.clearTimeout(expiryTimer)
        if (ttl < 2147483647)
          expiryTimer = window.setTimeout(() => {
            reset()
            warn(unavailable)
          }, ttl)
        show(result)
        poll = window.setTimeout(read, 30000)
      } catch (e) {
        if (controller.signal.aborted) return
        reset()
        warn(
          e instanceof Error && e.message === unavailable
            ? unavailable
            : 'Access could not be verified. Reload to check the link.',
        )
      }
    }
    function revisit() {
      reset()
      if (document.visibilityState === 'visible') void read()
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) revisit()
    }
    document.addEventListener('visibilitychange', revisit)
    window.addEventListener('pagehide', reset)
    window.addEventListener('pageshow', restore)
    if (document.visibilityState === 'visible') void read()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', revisit)
      window.removeEventListener('pagehide', reset)
      window.removeEventListener('pageshow', restore)
    }
  }, [attempt, error, key, legacy])
  if (error)
    return (
      <Shell>
        <div className="gate-card">
          <div className="cg-eyebrow">Private invitation</div>
          <h1>Profile unavailable</h1>
          <p role="alert">{error}</p>
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                warn('')
                retry((x) => x + 1)
              }}
            >
              Try again
            </button>
            {switchAccount && (
              <a className="link" target="_top" href={switchAccount}>
                Switch account
              </a>
            )}
            <button className="link" onClick={close}>
              Close profile
            </button>
          </div>
        </div>
      </Shell>
    )
  if (!viewer) return <Framing error="" />
  return (
    <main className="cg">
      <div className="cg-width cg-bar">
        {logo}
        <span className="cg-status">
          <LockKeyhole size={15} />
          Private · Expires {expiry(viewer.expires)}
        </span>
        <button className="link" onClick={close}>
          <X size={16} />
          Close profile
        </button>
      </div>
      <Reading
        key={key + (viewer.activityEpoch || '')}
        path={'path' in link ? link.path : undefined}
        epoch={viewer.activityEpoch}
        copy={viewer.copy}
        concierge={viewer.concierge}
        verify={async (signal) => {
          const current = () =>
            viewer.expires > Date.now() && (!legacy || location.hash.slice(1) === key)
          try {
            if (
              current() &&
              (await access<{ active: boolean }>(link, 'check', signal)).active &&
              current()
            )
              return true
          } catch {
            /* A failed check closes this shared view. */
          }
          if (!signal.aborted) {
            show(undefined)
            warn('Access could not be verified. Reload to check the link.')
          }
          return false
        }}
      />
    </main>
  )
}
