'use client'
import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  Settings2,
  Share2,
  LockKeyhole,
  ArrowRight,
  Copy,
  ExternalLink,
} from 'lucide-react'
import { sample, type Mode } from '@/domain/studio'
import { careerSource } from '@/domain/stories'
import {
  approvedCopy,
  initialSelection,
  project,
  sharedPath,
  type Selection,
  type Desk,
  type Shared,
} from '@/domain/profile-links'
import { Modal } from '../shared'
import Explore from './explore'

async function request<T>(action: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/employer', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'employer' },
    body: JSON.stringify(action),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(15000),
  })
  if (
    process.env.NODE_ENV === 'development' &&
    response.status === 401 &&
    action.action === 'desk' &&
    action.mode === 'sample'
  ) {
    const cache = JSON.parse(sessionStorage.getItem('preview-sample') || 'null')
    return { source: careerSource(cache?.data || sample()), links: [], version: 0 } as T
  }
  const result = (await response.json()) as T & { message?: string }
  if (!response.ok) throw Error(result.message || 'Could not verify the profile.')
  return result
}
function failure(e: unknown) {
  return e instanceof Error && e.message.length < 150
    ? e.message
    : 'Could not load the profile. Check your connection and retry.'
}
const expiry = (n: number) =>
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
function Framing({ error }: { error: string }) {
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
function customizeCount(n: number) {
  return n === 1 ? '1 role' : n + ' roles'
}
function Customize({
  desk,
  current,
  save,
  close,
  mode,
}: {
  desk: Desk
  current: Selection
  save: (s: Selection) => void
  close: () => void
  mode: Mode
}) {
  const [draft, set] = useState(current)
  const { profile, chapters } = desk.source
  const toggle = (key: 'roles' | 'stories', id: string) => {
    const arr = draft[key]
    const next = { ...draft, [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id] }
    const available = new Set(
      chapters.filter((j) => next.roles.includes(j.id)).flatMap((j) => j.stories.map((s) => s.id)),
    )
    set({ ...next, stories: next.stories.filter((x) => available.has(x)) })
  }
  return (
    <Modal title="Choose what to share" close={close} error="">
      <div className="cg-controls">
        <p>
          Your name appears with each selected role, its company, dates, description,
          responsibilities and figures. Check the preview for details you want to keep private.
        </p>
        <fieldset>
          <legend>Profile</legend>
          {(
            [
              ['title', 'Headline'],
              ['location', 'Location'],
              ['summary', 'Summary'],
              ['skills', 'Profile skills'],
            ] as const
          ).map(
            ([key, label]) =>
              profile[key].length > 0 && (
                <label className="check" key={key}>
                  <input
                    type="checkbox"
                    checked={draft[key]}
                    onChange={() => set({ ...draft, [key]: !draft[key] })}
                  />
                  <span>
                    {label}
                    <small>
                      {Array.isArray(profile[key]) ? profile[key].join(', ') : profile[key]}
                    </small>
                  </span>
                </label>
              ),
          )}
        </fieldset>
        <fieldset>
          <legend>Roles and approved stories</legend>
          {chapters.map((j) => (
            <div key={j.id}>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!draft.roles.includes(j.id) && draft.roles.length >= 100}
                  checked={draft.roles.includes(j.id)}
                  onChange={() => toggle('roles', j.id)}
                />
                <span>
                  {j.role}
                  <small>
                    {j.company} ·{' '}
                    {[j.startDate, j.endDate].filter(Boolean).join(' – ') || 'Dates not listed'}
                  </small>
                </span>
              </label>
              {draft.roles.includes(j.id) &&
                j.stories.map((s) => (
                  <label key={s.id} className="check cg-story">
                    <input
                      type="checkbox"
                      disabled={!draft.stories.includes(s.id) && draft.stories.length >= 100}
                      checked={draft.stories.includes(s.id)}
                      onChange={() => toggle('stories', s.id)}
                    />
                    {s.content.headline}
                  </label>
                ))}
            </div>
          ))}
        </fieldset>
        <small>
          Choose up to 100 roles and 100 stories. Each selected story includes its skill tags.{' '}
          <a href={'/stories?mode=' + mode}>Manage approved stories</a>
        </small>
        <label className="check">
          <input
            type="checkbox"
            checked={!!draft.concierge}
            onChange={(e) => set({ ...draft, concierge: e.target.checked })}
          />
          <span>
            Enable AI career concierge
            <small>
              Let this recipient ask follow-up questions and listen to excerpts from the selected
              content on supported devices. Turn off for a timeline without Q&A.
            </small>
          </span>
        </label>
        <small>
          This selection applies to the next link. It resets when you reload. Existing links keep
          their original selection.
        </small>
        <button className="btn" disabled={!draft.roles.length} onClick={() => save(draft)}>
          Preview selection <ArrowRight />
        </button>
      </div>
    </Modal>
  )
}
function Share({
  desk,
  selection,
  close,
  update,
}: {
  desk: Desk
  selection: Selection
  close: () => void
  update: (d: Desk) => void
}) {
  const [recipient, address] = useState(''),
    [days, duration] = useState(14),
    [consent, approve] = useState(false)
  const [busy, working] = useState(false),
    [error, warn] = useState(''),
    [message, announce] = useState(''),
    [confirm, confirmRevoke] = useState('')
  const [stale, refresh] = useState(false)
  const valid = approvedCopy(desk.source, selection)
  async function write(token?: string) {
    if (busy) return
    working(true)
    warn('')
    announce('')
    try {
      const result = await request<Desk>(
        token
          ? { action: 'revoke', token }
          : { action: 'issue', version: desk.version, recipient, days, selection, consent },
      )
      // Never approve an unseen revision after an unrelated tab changed this preview.
      if (token && desk.version !== result.version) {
        refresh(true)
        update({ ...desk, links: result.links })
      } else update(result)
      approve(false)
      address('')
      confirmRevoke('')
      announce(token ? 'Link revoked.' : 'Link created. Copy it below. No email was sent.')
    } catch (e) {
      warn(failure(e))
      approve(false)
    } finally {
      working(false)
    }
  }
  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      announce('Link copied.')
    } catch {
      announce('Select the link below and copy it manually.')
    }
  }
  return (
    <Modal
      title="Share your profile"
      close={() => {
        if (!busy) close()
      }}
      error={error}
    >
      <div className="cg-controls" aria-busy={busy}>
        <p>
          Only you and the named account can open this link. It doesn’t grant site access. On an
          owner-only site, only you can test it.
        </p>
        {stale ? (
          <p role="alert">Your profile changed. Reload to review it before sharing.</p>
        ) : (
          valid && (
            <form
              className="cg-controls"
              onSubmit={(e) => {
                e.preventDefault()
                void write()
              }}
            >
              <label>
                Employer email
                <input
                  type="email"
                  required
                  autoComplete="off"
                  maxLength={200}
                  placeholder="name@company.com"
                  value={recipient}
                  onChange={(e) => {
                    address(e.target.value)
                    approve(false)
                  }}
                />
              </label>
              <label>
                Link lifetime
                <select
                  value={days}
                  onChange={(e) => {
                    duration(Number(e.target.value))
                    approve(false)
                  }}
                >
                  {[7, 14, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  required
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => approve(e.target.checked)}
                />
                <span>
                  I reviewed the preview and approve sharing{' '}
                  {customizeCount(selection.roles.length)} and {selection.stories.length}{' '}
                  {selection.stories.length === 1 ? 'story' : 'stories'} with this account. The AI
                  career concierge is {selection.concierge ? 'on' : 'off'}.
                </span>
              </label>
              <button className="btn" disabled={busy || !consent || !recipient.trim()}>
                Create private link
              </button>
            </form>
          )
        )}
        <small>
          Editing shared details or hiding a shared story revokes the affected links. Revocation
          can’t recall copies already made.
        </small>
        <h3>Active links · {desk.links.length}</h3>
        <div role="status" className="gold">
          {message}
        </div>
        {desk.links.map((l) => {
          const path = sharedPath(l.token),
            url = location.origin + path
          return (
            <div className="cg-permit" key={l.token}>
              <b>{l.recipient}</b>
              <small>
                {customizeCount(l.roles)} ·{' '}
                {l.concierge === undefined
                  ? 'Profile search'
                  : l.concierge
                    ? 'Concierge on'
                    : 'Concierge off'}{' '}
                · Expires {expiry(l.expires)}
              </small>
              <input
                aria-label={'Link for ' + l.recipient}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                value={url}
              />
              <div className="actions">
                <button className="link" onClick={() => copyUrl(url)}>
                  <Copy size={15} />
                  Copy link
                </button>
                <a className="link" href={path} target="_blank" rel="noreferrer">
                  Open link <ExternalLink size={15} />
                </a>
                {l.token === confirm ? (
                  <>
                    <button className="link" disabled={busy} onClick={() => write(l.token)}>
                      Confirm revoke
                    </button>
                    <button className="link" onClick={() => confirmRevoke('')}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button disabled={busy} className="link" onClick={() => confirmRevoke(l.token)}>
                    Revoke
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

function Owner({ initial, mode }: { initial: Desk; mode: Mode }) {
  const [desk, update] = useState(initial),
    [selection, select] = useState(() => initialSelection(initial.source))
  const [modal, show] = useState<'customize' | 'share' | ''>('')
  const close = () => show('')
  const path = '/?mode=' + mode + '#career'
  const copy = project(desk.source, selection)
  const ready = !!copy.profile.name && !!copy.chapters.length
  return (
    <main className="cg">
      <div className="cg-bar cg-width">
        <a href={path} className="link">
          <ArrowLeft size={17} /> My Webume
        </a>
        <span className="cg-status">
          {mode === 'sample' ? 'Sample preview' : 'Private preview'}
        </span>
        <div className="actions">
          {ready && (
            <button className="btn ghost" onClick={() => show('customize')}>
              <Settings2 />
              Customize
            </button>
          )}
          {mode === 'personal' ? (
            <button
              className="btn"
              onClick={() => show('share')}
              disabled={!ready && !desk.links.length}
            >
              <Share2 />
              Share profile
            </button>
          ) : (
            <a className="btn" href="/employer?mode=personal">
              Use my Webume <ArrowRight />
            </a>
          )}
        </div>
      </div>
      {ready ? (
        <Explore key={JSON.stringify(selection)} copy={copy} concierge={selection.concierge} />
      ) : (
        <div className="cg-width cg-wait">
          <div className="cg-eyebrow">Employer profile</div>
          <h1>Start with a role.</h1>
          <p>
            Add your display name and at least one career chapter in My Webume. Then choose what
            employers can explore.
          </p>
          <div className="actions">
            <a href={path} className="btn">
              Edit my Webume
            </a>
            {mode === 'personal' && (
              <a href="/employer?mode=sample" className="link">
                Explore a sample
              </a>
            )}
          </div>
        </div>
      )}
      {modal === 'customize' && (
        <Customize
          desk={desk}
          current={selection}
          close={close}
          mode={mode}
          save={(s) => {
            select(s)
            close()
            window.scrollTo(0, 0)
          }}
        />
      )}
      {modal === 'share' && (
        <Share desk={desk} selection={selection} close={close} update={update} />
      )}
    </main>
  )
}
export default function Employer() {
  const [desk, setDesk] = useState<{ initial: Desk; mode: Mode }>(),
    [viewer, show] = useState<Shared & { token: string }>(),
    [denied, deny] = useState(false),
    [error, warn] = useState('')
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const shared = params.has('view') || !!location.hash
    let seq = 0,
      disposed = false,
      timer: number | undefined,
      expiryTimer: number | undefined
    function reset() {
      ++seq
      window.clearTimeout(timer)
      window.clearTimeout(expiryTimer)
      show(undefined)
      warn('')
    }
    async function read() {
      const id = ++seq
      try {
        if (shared) {
          const token = location.hash.slice(1)
          if (params.get('view') !== 'shared' || !token)
            throw Error('Use the complete link from the candidate.')
          const result = await request<Shared>({ action: 'open', token })
          if (disposed || seq !== id) return
          const ttl = result.expires - Date.now()
          if (ttl <= 0) throw Error('This link has expired.')
          warn('')
          show({ ...result, token })
          window.clearTimeout(expiryTimer)
          if (ttl < 2147483647)
            expiryTimer = window.setTimeout(() => {
              reset()
              warn('This link has expired.')
            }, ttl)
          timer = window.setTimeout(read, 30000)
        } else {
          const mode = params.get('mode') === 'sample' ? 'sample' : 'personal'
          const initial = await request<Desk>({ action: 'desk', mode })
          if (!disposed && seq === id) setDesk({ initial, mode })
        }
      } catch (e) {
        if (!disposed && id === seq) {
          reset()
          warn(failure(e))
        }
      }
    }
    function revisit() {
      reset()
      if (document.visibilityState === 'visible') void read()
    }
    function change() {
      reset()
      void read()
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) change()
    }
    if (shared) {
      document.addEventListener('visibilitychange', revisit)
      window.addEventListener('hashchange', change)
      window.addEventListener('pageshow', restore)
      window.addEventListener('pagehide', reset)
    }
    void read()
    return () => {
      disposed = true
      window.clearTimeout(timer)
      window.clearTimeout(expiryTimer)
      document.removeEventListener('visibilitychange', revisit)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('pagehide', reset)
    }
  }, [])
  if (denied) return <Framing error="Access could not be verified. Reload to check the link." />
  if (viewer)
    return (
      <main className="cg">
        <div className="cg-width cg-bar">
          {logo}
          <span className="cg-status">
            <LockKeyhole size={15} />
            Private · Expires {expiry(viewer.expires)}
          </span>
        </div>
        <Explore
          key={viewer.token}
          copy={viewer.copy}
          concierge={viewer.concierge}
          verify={async (signal) => {
            try {
              if (viewer.expires > Date.now() && viewer.token === location.hash.slice(1)) {
                const state = await request<{ active: boolean }>(
                  { action: 'check', token: viewer.token },
                  signal,
                )
                if (
                  state.active &&
                  viewer.expires > Date.now() &&
                  viewer.token === location.hash.slice(1)
                )
                  return true
              }
            } catch {
              /* A network failure also closes the shared view. */
            }
            if (!signal.aborted) deny(true)
            return false
          }}
        />
      </main>
    )
  return desk ? <Owner {...desk} /> : <Framing error={error} />
}
