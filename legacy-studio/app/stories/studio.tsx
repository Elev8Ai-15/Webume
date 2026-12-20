'use client'
import { useState, useEffect, useRef, useEffectEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  Eye,
  Feather,
  FileText,
  LockKeyhole,
  Mic,
  Plus,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  draftFrom,
  pendingStory,
  skillIdeas,
  storySteps,
  storyUrl,
  type Narrative,
} from '@/domain/stories'
import {
  empty,
  sample,
  transition,
  reviewGaps,
  type Studio,
  type Mode,
  type Case,
  type Command,
} from '@/domain/studio'
import { post } from '../cases'
import { StoryExcerpt } from '../career'
import { EmployerView } from '../employer'
import { Modal, Ask, Field, date, download } from '../shared'

type Snapshot = { data: Studio; version: number; local?: boolean }
type StudioState = Snapshot & { mode: Mode }
function candidates(data: Studio) {
  return data.cases.filter(
    (c) => c.status !== 'Withdrawn' || data.stories?.some((s) => s.id === c.id),
  )
}
function readLocal(mode: Mode): Snapshot {
  const cached = sessionStorage.getItem('preview-' + mode)
  return cached ? JSON.parse(cached) : { version: 0, data: mode === 'sample' ? sample() : empty() }
}
async function load(mode: Mode): Promise<StudioState> {
  const res = await fetch('/api/studio?mode=' + mode, { cache: 'no-store' })
  if (res.status === 401 && process.env.NODE_ENV === 'development')
    return { ...readLocal(mode), mode, local: true }
  if (!res.ok) throw Error('Open your signed-in studio to load your stories.')
  return { ...(await res.json()), mode }
}
function fileFor(data: Studio, id: string) {
  const c = data.cases.find((c) => c.id === id)
  return JSON.stringify([
    c,
    data.stories?.find((s) => s.id === id),
    data.chapters.find((j) => j.id === c?.chapter),
  ])
}
export default function StoryStudio() {
  const [snap, setSnap] = useState<StudioState>(),
    [id, select] = useState(''),
    [error, warn] = useState(''),
    [showView, preview] = useState(false)
  const [ask, setAsk] = useState(''),
    [dirty, mark] = useState(false),
    [busy, working] = useState(false)
  const request = useRef(0)
  async function start() {
    const seq = ++request.current
    warn('')
    try {
      const m =
        new URLSearchParams(location.search).get('mode') === 'sample' ? 'sample' : 'personal'
      const state = await load(m)
      if (seq !== request.current) return
      const requested = location.hash.slice(1)
      const options = candidates(state.data)
      const target = options.find((c) => c.id === requested)
      const chosen =
        target || options.find((c) => c.id === state.data.stories?.[0]?.id) || options[0]
      if (requested && !target)
        warn('The requested case is unavailable. Check the workspace or choose another interview.')
      setSnap(state)
      select(requested && !target ? '' : chosen?.id || '')
    } catch {
      if (seq === request.current)
        warn('Could not load the studio. Check your sign-in and connection.')
    }
  }
  const invalidate = useEffectEvent(() => {
    request.current++
  })
  useEffect(() => {
    let disposed = false
    queueMicrotask(() => {
      if (!disposed) void start()
    })
    return () => {
      disposed = true
      invalidate()
    }
  }, [])
  useEffect(() => {
    if (!dirty && !busy) return
    function protect(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [dirty, busy])
  const mode = snap?.mode || 'personal'
  const options = snap ? candidates(snap.data) : []
  const source = options.find((c) => c.id === id)
  const base = '/?mode=' + mode
  const other = mode === 'sample' ? 'personal' : 'sample'
  function choose(value: string) {
    if (busy) return
    if (dirty && value !== ask) {
      setAsk(value)
      return
    }
    history.replaceState(null, '', storyUrl(mode, value))
    setAsk('')
    select(value)
    mark(false)
    warn('')
  }
  return (
    <>
      <div className="story-room">
        <header>
          <div className="wrap top">
            <a href={base} className="brand">
              <span className="webume-logo" aria-hidden />
              Webume
            </a>
            {snap && (
              <span className="story-id">
                <LockKeyhole size={15} />
                {snap.local
                  ? 'Local preview'
                  : mode === 'sample'
                    ? 'Sample workspace'
                    : 'Personal workspace'}
              </span>
            )}
            <a className="link" href={base + '#career'}>
              <ArrowLeft size={17} />
              My Webume
            </a>
          </div>
        </header>
        <main className="story-shell">
          <div className="story-hero">
            <div>
              <div className="eyebrow">Legacy Intelligence</div>
              <h1>
                Career <em>stories</em>
              </h1>
              <p>Show how you think through a problem and what you did about it.</p>
            </div>
            {snap && (
              <div className="story-switch">
                <a className="link" href={storyUrl(other)}>
                  {mode === 'sample' ? 'Open personal stories' : 'Explore sample stories'}
                  <ArrowRight size={16} />
                </a>
                <a className="btn ghost" href={'/interview?mode=' + mode}>
                  <Mic />
                  New interview
                </a>
              </div>
            )}
          </div>
          {error && (
            <div role="alert" className="error">
              {error}{' '}
              {!snap && (
                <button className="link" onClick={start}>
                  Retry
                </button>
              )}
            </div>
          )}
          {!snap && !error && <p role="status">Loading your interviews…</p>}
          {snap && options.length === 0 && (
            <div className="story-empty panel">
              <Feather size={38} />
              <h2>Start with a moment you remember.</h2>
              <p>
                Tell Ellis about a decision you made at work. Save the interview, then turn it into
                a story for your Webume.
              </p>
              <div className="actions">
                <a className="btn" href={'/interview?mode=' + mode}>
                  Start an interview <ArrowRight />
                </a>
                <a
                  className="link"
                  href={mode === 'personal' ? storyUrl('sample', 'c1') : base + '#vault'}
                >
                  {mode === 'personal' ? 'See a fictional example' : 'Open knowledge vault'}
                </a>
              </div>
            </div>
          )}
          {snap && options.length > 0 && (
            <>
              <div className="story-choose">
                <label>
                  <BookOpen size={19} />
                  <span>Source interview</span>
                  <select
                    aria-label="Source interview"
                    value={id}
                    disabled={busy}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {!id && (
                      <option value="" disabled>
                        Choose a case
                      </option>
                    )}
                    {options.map((c) => {
                      const saved = snap.data.stories?.find((s) => s.id === c.id)
                      return (
                        <option key={c.id} value={c.id}>
                          {c.title} ·{' '}
                          {saved?.included
                            ? 'In employer view'
                            : saved
                              ? 'Private story'
                              : 'New story'}{' '}
                          · {c.origin}
                        </option>
                      )
                    })}
                  </select>
                </label>
                <button className="link" onClick={() => preview(true)}>
                  <Eye />
                  Employer view
                </button>
              </div>
              {mode === 'sample' && (
                <small className="story-demo">
                  Sample workspace · Fictional interviews and outcomes. Edits stay separate from
                  your personal Webume.
                </small>
              )}
              {source && (
                <Editor
                  key={source.id}
                  source={source}
                  snap={snap}
                  refresh={setSnap}
                  mark={mark}
                  working={working}
                  busy={busy}
                  onView={() => preview(true)}
                />
              )}
            </>
          )}
        </main>
        <footer className="wrap">
          <span>
            <ShieldCheck size={16} />
            Your case evidence stays in the vault.
          </span>
          <a className="link" href={base + '#vault'}>
            Knowledge vault <ChevronRight />
          </a>
        </footer>
      </div>
      {ask && (
        <Modal title="Leave your edits?" close={() => setAsk('')} error="">
          <p>Your changes to this story haven’t been saved.</p>
          <div className="actions">
            <button className="btn" onClick={() => setAsk('')}>
              Keep editing
            </button>
            <button className="link danger" onClick={() => choose(ask)}>
              Discard edits and switch
            </button>
          </div>
        </Modal>
      )}
      {showView && snap && (
        <Modal title="Employer view" wide error="" close={() => preview(false)}>
          <EmployerView mode={mode} local={snap.local} />
        </Modal>
      )}
    </>
  )
}

function Editor({
  source: c,
  snap,
  refresh,
  mark,
  working,
  busy,
  onView,
}: {
  source: Case
  snap: StudioState
  refresh: (s: StudioState) => void
  mark: (v: boolean) => void
  working: (v: boolean) => void
  busy: boolean
  onView: () => void
}) {
  const { data, mode } = snap
  const story = data.stories?.find((s) => s.id === c.id)
  const chapter = data.chapters.find((j) => j.id === c.chapter)
  const original = story?.content || draftFrom(c)
  const [form, write] = useState<Narrative>(original)
  const [skill, setSkill] = useState(''),
    [skillError, explain] = useState(''),
    [permission, allow] = useState(false)
  const [notice, tell] = useState(''),
    [problem, warn] = useState(''),
    [conflict, stale] = useState(false)
  const [confirmDelete, resetDelete] = useState(0)
  const saving = useRef(false)
  const gaps = reviewGaps(c)
  const inactive = c.status === 'Withdrawn' || !chapter
  const dirty = JSON.stringify(form) !== JSON.stringify(original) || !!skill.trim()
  const pending = pendingStory(form)
  const ideas = skillIdeas(form, data.profile.skills)
  const showPermission = story && !story.included && !dirty && !pending.length && !inactive
  useEffect(() => {
    mark(dirty)
  }, [dirty, mark])
  function update(patch: Partial<Narrative>) {
    write({ ...form, ...patch })
    allow(false)
    tell('')
    explain('')
    resetDelete((v) => v + 1)
    if (!conflict) warn('')
  }
  function add(v: string, custom = false) {
    const value = v.trim()
    if (!value || form.skills.length >= 6) return
    if (form.skills.some((s) => s.toLowerCase() === value.toLowerCase())) {
      explain('You already selected that skill.')
      return
    }
    update({ skills: [...form.skills, value] })
    if (custom) setSkill('')
  }
  async function persist(cmd: Command, success: string) {
    if (saving.current) return
    saving.current = true
    working(true)
    warn('')
    tell('')
    allow(false)
    try {
      let response: Snapshot
      if (snap.local && process.env.NODE_ENV === 'development') {
        const current = readLocal(mode)
        if (current.version !== snap.version) throw Error('This workspace changed in another tab.')
        response = {
          data: transition(current.data, cmd, { mode }),
          version: snap.version + 1,
          local: true,
        }
        sessionStorage.setItem('preview-' + mode, JSON.stringify(response))
      } else response = await post({ mode, version: snap.version, cmd })
      const kept = response.data.stories.find((s) => s.id === c.id)
      if (cmd.type !== 'hideStory' || !dirty) {
        write(kept?.content || draftFrom(c))
        setSkill('')
        mark(false)
      }
      refresh({ ...response, mode })
      stale(false)
      tell(success)
      resetDelete((v) => v + 1)
    } catch (e) {
      const err = (e as Error).message
      if (/another tab/.test(err)) stale(true)
      warn(err || 'Could not save. Your edits are still here.')
    } finally {
      working(false)
      saving.current = false
    }
  }
  async function checkVersion() {
    working(true)
    try {
      const next = await load(mode)
      if (fileFor(next.data, c.id) !== fileFor(data, c.id)) {
        warn(
          'This story or its source changed. Download your edits before reloading the most recent version.',
        )
        return
      }
      refresh(next)
      warn('')
      allow(false)
      stale(false)
      tell('Workspace refreshed. Your edits are ready to save.')
    } catch {
      warn('Could not check the latest version. Please try again.')
    } finally {
      working(false)
    }
  }
  const status = inactive
    ? 'Source withdrawn'
    : dirty
      ? 'Unsaved edits'
      : story?.included
        ? 'In employer view'
        : story
          ? 'Private draft'
          : 'New draft'
  return (
    <div className="story-layout">
      <div className="story-editor">
        <div className="story-edit-head">
          <h2>In your words</h2>
          <span className="story-state">
            {story?.included && !dirty ? <Check size={16} /> : <LockKeyhole size={15} />}
            {status}
          </span>
        </div>
        {!story && (
          <p className="hint">
            We started with your title, observation and clue. Remove sensitive details and add your
            action and result.
          </p>
        )}
        {inactive && (
          <p className="hint">
            This story is archived and private. You can download the text or delete the story.
          </p>
        )}
        <fieldset disabled={busy || inactive} className="story-fields">
          <Field
            label="Story headline"
            value={form.headline}
            max={110}
            on={(headline) => update({ headline })}
          />
          {storySteps.map(([k, label, help], i) => (
            <label className="story-field" key={k}>
              <span>
                <i>0{i + 1}</i>
                {label}
              </span>
              <textarea
                aria-label={label}
                maxLength={1200}
                rows={3}
                value={form[k]}
                placeholder={help}
                onChange={(e) => update({ [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="story-skills">
            <div className="line">
              <b>Skills this story shows</b>
              <small>{form.skills.length} / 6</small>
            </div>
            {form.skills.length > 0 && (
              <div className="actions picked">
                {form.skills.map((s) => (
                  <button
                    key={s}
                    className="story-skill"
                    aria-label={'Remove ' + s}
                    onClick={() => update({ skills: form.skills.filter((v) => v !== s) })}
                  >
                    {s}
                    <X size={14} />
                  </button>
                ))}
              </div>
            )}
            {form.skills.length < 6 && (
              <>
                {!!ideas.length && (
                  <>
                    <small>Suggestions from your story and profile</small>
                    <div className="actions">
                      {ideas.map((s) => (
                        <button
                          className="story-skill"
                          key={s}
                          disabled={!!skill.trim() && form.skills.length === 5}
                          onClick={() => add(s)}
                        >
                          <Plus size={14} />
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    add(skill, true)
                  }}
                  className="story-add"
                >
                  <input
                    aria-label="Custom skill"
                    placeholder="Add another skill"
                    value={skill}
                    maxLength={70}
                    onChange={(e) => {
                      setSkill(e.target.value)
                      allow(false)
                      explain('')
                      tell('')
                    }}
                  />
                  <button className="btn ghost" disabled={!skill.trim()}>
                    Add skill
                  </button>
                </form>
                {skillError && <small role="alert">{skillError}</small>}
              </>
            )}
          </div>
        </fieldset>
        <div className="story-choices">
          {!inactive && (
            <>
              {dirty && story?.included && (
                <p className="hint">
                  Your last included version is still in employer view. Saving these edits makes the
                  story private again.
                </p>
              )}
              {form.headline.trim().length < 3 && (
                <small>Use at least three characters in the headline.</small>
              )}
              {!!skill.trim() && <small>Add or clear your custom skill before saving.</small>}
              {(!story || dirty) && (
                <button
                  className="btn"
                  disabled={busy || conflict || form.headline.trim().length < 3 || !!skill.trim()}
                  onClick={() =>
                    persist({ type: 'saveStory', id: c.id, data: form }, 'Private story saved.')
                  }
                >
                  <Save />
                  {busy ? 'Saving…' : 'Save private story'}
                </button>
              )}
              {story && !dirty && !story.included && pending.length > 0 && (
                <p className="hint">
                  Complete each part with at least eight characters before including this story in
                  employer view. Still needed — {pending.join(', ')}.
                </p>
              )}
              {showPermission && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={permission}
                      onChange={(e) => allow(e.target.checked)}
                    />
                    I’ve reviewed this story and its skills. I have permission to include them in
                    copies of my Webume for employers.
                  </label>
                  <button
                    className="btn"
                    disabled={busy || conflict || !permission}
                    onClick={() =>
                      persist(
                        { type: 'includeStory', id: c.id, permission: true },
                        'Included in employer view. No link was published.',
                      )
                    }
                  >
                    <Check />
                    Include in employer view
                  </button>
                </>
              )}
              {story?.included && (
                <>
                  <button
                    className="btn ghost"
                    disabled={busy || conflict}
                    onClick={() =>
                      persist(
                        { type: 'hideStory', id: c.id },
                        'Removed from future employer copies. The private story is still saved.',
                      )
                    }
                  >
                    <LockKeyhole />
                    Remove from employer view
                  </button>
                  <small>Copies already downloaded won’t change.</small>
                </>
              )}
            </>
          )}
          {notice && (
            <div className="story-ok" role="status">
              <Check size={17} />
              {notice}
            </div>
          )}
          {problem && (
            <div className="error" role="alert">
              {problem}
            </div>
          )}
          {conflict && (
            <div className="actions">
              <button disabled={busy} className="link" onClick={checkVersion}>
                Check latest version
              </button>
              <button className="link" onClick={() => location.reload()}>
                Reload studio
              </button>
            </div>
          )}
          {story && (
            <small>
              Last saved {date(story.at)} ·{' '}
              {mode === 'personal' ? 'Personal workspace' : 'Sample workspace'}
            </small>
          )}
          <div className="actions">
            {(inactive || conflict) && (
              <button className="link" onClick={() => download(form, 'Webume-story-draft.json')}>
                <Download />
                Download edits
              </button>
            )}
            {dirty && (
              <button
                className="link"
                disabled={busy}
                onClick={() => {
                  write(original)
                  setSkill('')
                  allow(false)
                  explain('')
                  tell('')
                }}
              >
                Undo edits
              </button>
            )}
            {story && !busy && !conflict && (
              <Ask
                key={confirmDelete}
                label="Delete story"
                button="Delete story only"
                run={() =>
                  persist(
                    { type: 'deleteStory', id: c.id },
                    'Story deleted. The source case is still in your vault.',
                  )
                }
              />
            )}
          </div>
        </div>
      </div>
      <aside className="story-proof">
        <div className="story-proof-head">
          <span>
            <Eye size={17} />
            Story preview
          </span>
          <span>{4 - pending.length} of 4 complete</span>
        </div>
        <div className="story-paper">
          <div className="story-byline">
            <span className="webume-logo" aria-hidden />
            <span>{mode === 'sample' ? 'Sample Webume' : data.profile.name || 'My Webume'}</span>
            <Feather size={22} />
          </div>
          <div className="story-company">
            {chapter ? chapter.role + ' · ' + chapter.company : c.origin}
          </div>
          <StoryExcerpt value={form} preview />
        </div>
        <p className="hint">
          {story?.included && !dirty
            ? 'This story is included in your employer view.'
            : 'This preview is private. Only stories you explicitly include appear in your employer copies.'}
        </p>
        {story?.included && (
          <button className="link" onClick={onView}>
            View full Webume <ArrowRight />
          </button>
        )}
        <section className="story-review">
          <div className="line">
            <h3>Expert review</h3>
            <small>{c.status}</small>
          </div>
          <p className="hint">
            {c.status === 'Draft'
              ? gaps.length
                ? 'Your case still needs ' + gaps.join(', ') + '.'
                : 'Your case has all the required fields. Check your permission before submitting.'
              : c.status === 'Returned'
                ? 'Your reviewer requested a revision. See the feedback in the vault.'
                : 'Case review and employer visibility are separate decisions.'}
          </p>
          <a className="link" href={'/?mode=' + mode + '#case=' + c.id}>
            <FileText />
            Open source case <ArrowRight />
          </a>
        </section>
      </aside>
    </div>
  )
}
