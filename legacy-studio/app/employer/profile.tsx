'use client'
import { useState, useEffect } from 'react'
import { ArrowLeft, Settings2, Share2, ArrowRight, Copy, ExternalLink } from 'lucide-react'
import { sample, type Mode } from '@/domain/studio'
import { careerSource } from '@/domain/stories'
import {
  approvedCopy,
  initialSelection,
  project,
  profileUrl,
  pathName,
  suggestedName,
  type Selection,
  type Desk,
} from '@/domain/profile-links'
import { Modal } from '../shared'
import Explore from './explore'
import Insights from './insights'
import { Receiver, Framing, expiry, Invitation } from './receiver'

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
  update: React.Dispatch<React.SetStateAction<Desk>>
}) {
  const [recipient, address] = useState(''),
    [slug, rename] = useState(() => suggestedName(desk.source.profile.name)),
    [days, duration] = useState(14),
    [offer, enable] = useState(false),
    [consent, approve] = useState(false)
  const [saving, working] = useState(false),
    [error, warn] = useState(''),
    [message, announce] = useState(''),
    [confirm, confirmRevoke] = useState('')
  const [stale, markStale] = useState(false)
  const [requested, refresh] = useState<number | null>(desk.version)
  const busy = saving || requested !== null
  // Refresh permission summaries, never the underlying preview or its revision.
  useEffect(() => {
    if (requested === null) return
    const controller = new AbortController()
    const { signal } = controller
    void request<Desk>({ action: 'desk', mode: 'personal' }, signal)
      .then(({ version, links }) => {
        if (signal.aborted) return
        update((current) => ({ ...current, links }))
        if (version !== requested) markStale(true)
        confirmRevoke('')
        approve(false)
        warn('')
        announce('Active links refreshed.')
      })
      .catch((e) => {
        if (!signal.aborted) {
          warn('Could not refresh active links. ' + failure(e))
          announce('')
        }
      })
      .finally(() => {
        if (!signal.aborted) refresh(null)
      })
    return () => controller.abort()
  }, [requested, update])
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
          : {
              action: 'issue',
              version: desk.version,
              recipient,
              slug,
              days,
              selection,
              consent,
              insights: offer,
            },
      )
      // Never approve an unseen revision after an unrelated tab changed this preview.
      if (token && desk.version !== result.version) {
        markStale(true)
        update({ ...desk, links: result.links })
      } else update(result)
      approve(false)
      address('')
      enable(false)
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
          Only you and the named account can open this profile. The recipient also needs visitor
          access to this site. Creating a link doesn’t invite them or grant studio access.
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
              <fieldset disabled={busy}>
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
                  Profile URL name
                  <input
                    required
                    maxLength={36}
                    spellCheck={false}
                    autoComplete="off"
                    value={slug}
                    onChange={(e) => {
                      rename(e.target.value.toLowerCase())
                      approve(false)
                    }}
                    aria-invalid={!pathName.safeParse(slug).success}
                  />
                  <small>
                    {pathName.safeParse(slug).success
                      ? 'This name is visible in the URL. We add a unique ending to /p/' +
                        slug +
                        ' for each invitation.'
                      : 'Use lowercase letters, numbers and single hyphens between words.'}
                  </small>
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
                    type="checkbox"
                    checked={offer}
                    onChange={(e) => {
                      enable(e.target.checked)
                      approve(false)
                    }}
                  />
                  <span>
                    Offer optional activity sharing
                    <small>
                      Only if the employer agrees, show their visit day, roles opened and skills
                      selected in Employer insights. They can browse privately and erase activity.
                    </small>
                  </span>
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
                <button
                  className="btn"
                  disabled={
                    busy || !consent || !recipient.trim() || !pathName.safeParse(slug).success
                  }
                >
                  Create private link
                </button>
              </fieldset>
            </form>
          )
        )}
        <small>
          Editing shared details or hiding a shared story revokes the affected links. Revocation
          can’t recall copies already made.
        </small>
        <div className="actions">
          <h3>Active links · {desk.links.length}</h3>
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => refresh(desk.version)}
          >
            Refresh links
          </button>
        </div>
        <div role="status" className="gold">
          {message}
        </div>
        {desk.links.map((l) => {
          const path = profileUrl(l),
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
                · {l.insights ? 'Optional activity sharing' : 'Activity off'} · Expires{' '}
                {expiry(l.expires)}
              </small>
              <input
                aria-label={'Link for ' + l.recipient}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                value={url}
              />
              <div className="actions">
                <button className="link" disabled={busy} onClick={() => copyUrl(url)}>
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
  const [entrance, preview] = useState(false)
  const [report, showReport] = useState(
    () => new URLSearchParams(location.search).get('insights') === '1',
  )
  function switchReport(on: boolean) {
    const url = new URL(location.href)
    if (on) url.searchParams.set('insights', '1')
    else url.searchParams.delete('insights')
    history.replaceState(history.state, '', url)
    showReport(on)
    window.scrollTo(0, 0)
  }
  const path = '/?mode=' + mode + '#career'
  const copy = project(desk.source, selection)
  const ready = !!copy.profile.name && !!copy.chapters.length
  if (report)
    return (
      <Insights
        sample={mode === 'sample'}
        source={desk.source}
        request={request}
        back={() => switchReport(false)}
      />
    )
  if (entrance)
    return (
      <Invitation preview={{ copy, concierge: selection.concierge }} back={() => preview(false)} />
    )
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
          <button className="link" onClick={() => switchReport(true)}>
            Employer insights
          </button>
          {ready && (
            <button
              className="link"
              onClick={() => {
                preview(true)
                window.scrollTo(0, 0)
              }}
            >
              Preview entrance
            </button>
          )}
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
  const [desk, setDesk] = useState<{ initial: Desk; mode: Mode }>()
  const [legacy, openLegacy] = useState<string>()
  const [closed, finish] = useState(false)
  const [error, warn] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(location.search)
    if (params.has('view') || !!location.hash) {
      const sync = () => openLegacy(params.get('view') === 'shared' ? location.hash.slice(1) : '')
      queueMicrotask(() => {
        if (!controller.signal.aborted) sync()
      })
      window.addEventListener('hashchange', sync)
      return () => {
        controller.abort()
        window.removeEventListener('hashchange', sync)
      }
    }
    const mode = params.get('mode') === 'sample' ? 'sample' : 'personal'
    void request<Desk>({ action: 'desk', mode }, controller.signal)
      .then((initial) => {
        if (!controller.signal.aborted) setDesk({ initial, mode })
      })
      .catch((e) => {
        if (!controller.signal.aborted) warn(failure(e))
      })
    return () => controller.abort()
  }, [])
  if (closed) return <Invitation />
  if (legacy !== undefined)
    return legacy ? (
      <Receiver
        key={legacy}
        link={{ token: legacy }}
        close={() => {
          history.replaceState(null, '', '/p')
          finish(true)
        }}
      />
    ) : (
      <Framing error="Use the complete link from the candidate." />
    )
  return desk ? <Owner {...desk} /> : <Framing error={error} />
}
