'use client'
import { useState, useEffect, useRef, useEffectEvent } from 'react'
import {
  AudioLines,
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  LockKeyhole,
  PenLine,
  Volume2,
  Check,
  BookOpen,
  Headphones,
  RotateCcw,
} from 'lucide-react'
import { empty, sample, transition, type Studio, type Mode, type Command } from '@/domain/studio'
import {
  displayTime,
  fields,
  mergeTurn,
  question,
  questions,
  suggest,
  stopRequest,
  type Notes,
  type Turn,
} from '@/domain/interview'
import { storyUrl } from '@/domain/stories'
import { post } from '../cases'
import { Field } from '../shared'
import { liveCall, type Call } from './live-call'
import { guidedCall, supported, type Guide } from './guided'
type Phase = 'ready' | 'call' | 'review' | 'saved'
type Channel = 'live' | 'browser' | 'text'
type Snapshot = {
  data: Studio
  version: number
  voice?: 'trial' | 'live' | 'offline'
  local?: boolean
}
function Wave({ talking }: { talking: boolean }) {
  return (
    <div className={'sound ' + (talking ? 'talking' : '')} aria-hidden="true">
      <div className="ripples" />
      <div className="wave">
        {Array.from({ length: 39 }, (_, i) => (
          <i
            key={i}
            style={{
              height:
                6 +
                Math.round(
                  (1 - Math.abs(i - 19) / 20) *
                    (20 + 35 * Math.pow(Math.cos(i * 0.62 + 0.4), 2) + 14 * Math.sin(i * 5)),
                ) +
                'px',
              animationDelay: -i * 0.143 + 's',
            }}
          />
        ))}
      </div>
    </div>
  )
}
function TalkButton({
  call,
  disabled,
  live,
}: {
  call: () => void
  disabled: boolean
  live: boolean
}) {
  return (
    <button type="button" className="btn call-ellis" disabled={disabled} onClick={call}>
      <Phone />
      {live ? 'Call Ellis' : 'Call Ellis · Guided'}
    </button>
  )
}
export default function InterviewRoom() {
  const [phase, phaseTo] = useState<Phase>('ready'),
    [channel, channelTo] = useState<Channel>('text'),
    [mode, change] = useState<Mode>('personal')
  const [snap, setSnap] = useState<Snapshot>(),
    [error, warn] = useState(''),
    [consent, allow] = useState(false),
    [browser, canSpeak] = useState(false),
    [time, tick] = useState(0)
  const [status, setStatus] = useState(''),
    [blocked, block] = useState(false),
    [muted, mute] = useState(false),
    [turns, update] = useState<Turn[]>([]),
    [typed, type] = useState(''),
    [busy, work] = useState(false),
    [notes, edit] = useState<Notes>(suggest([]))
  const [chapter, select] = useState(''),
    [role, setRole] = useState(''),
    [company, setCompany] = useState(''),
    [askClear, confirmClear] = useState(false)
  const log = useRef<Turn[]>([]),
    session = useRef<Call | null>(null),
    pointer = useRef(0),
    run = useRef(0),
    entry = useRef<HTMLDivElement>(null),
    saving = useRef(false),
    current = useRef<Channel>('text'),
    started = useRef(false)
  const latest = useRef(0),
    lastTyped = useRef('')
  const [manual, guide] = useState(false)
  async function load(m: Mode) {
    const seq = ++latest.current
    warn('')
    change(m)
    guide(false)
    setSnap(undefined)
    allow(false)
    try {
      const r = await fetch('/api/studio?mode=' + m, { cache: 'no-store' })
      let data: Snapshot
      if (r.status === 401 && process.env.NODE_ENV === 'development') {
        data = JSON.parse(sessionStorage.getItem('preview-' + m) || 'null') || {
          data: m === 'sample' ? sample() : empty(),
          version: 0,
        }
        data.local = true
      } else {
        if (!r.ok) throw Error()
        data = await r.json()
      }
      if (seq !== latest.current) return
      setSnap(data)
      select(data.data.chapters[0]?.id || '')
    } catch {
      if (seq === latest.current)
        warn('Your workspace could not load. Check your connection and try again.')
    }
  }
  const endCurrent = useEffectEvent((reason: string) => end(reason, lastTyped.current))
  const dispose = useEffectEvent(() => {
    latest.current++
    run.current++
    started.current = false
    session.current?.stop()
    session.current = null
  })
  useEffect(() => {
    let disposed = false
    queueMicrotask(() => {
      if (disposed) return
      canSpeak(supported())
      void load(
        new URLSearchParams(window.location.search).get('mode') === 'sample'
          ? 'sample'
          : 'personal',
      )
    })
    const hide = () => {
      if (started.current) endCurrent('The call stopped when you left the page.')
    }
    window.addEventListener('pagehide', hide)
    return () => {
      disposed = true
      dispose()
      window.removeEventListener('pagehide', hide)
    }
  }, [])
  useEffect(() => {
    if (phase !== 'call' && phase !== 'review') return
    function protect(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [phase])
  useEffect(() => {
    if (phase !== 'call') return
    const start = Date.now()
    const t = setInterval(() => {
      const sec = Math.floor((Date.now() - start) / 1000)
      tick(sec)
      if (sec >= 720) endCurrent('The 12-minute interview has ended.')
    }, 500)
    return () => clearInterval(t)
  }, [phase])
  useEffect(() => {
    if (entry.current) entry.current.scrollTop = entry.current.scrollHeight
  }, [turns, phase])
  function put(t: Turn) {
    log.current = mergeTurn(log.current, [t])
    update(log.current)
  }
  function stop() {
    started.current = false
    run.current++
    session.current?.stop()
    session.current = null
    block(false)
    mute(false)
  }
  function end(reason = '', extra = '') {
    if (!started.current) return
    if (extra.trim() && current.current !== 'live')
      put({
        id: 'tail',
        who: 'You',
        text: extra.trim(),
        final: true,
        key: questions[pointer.current]?.[0],
      })
    stop()
    warn(reason)
    if (!log.current.some((t) => t.who === 'You') && current.current !== 'live') {
      phaseTo('ready')
      allow(false)
      return
    }
    if (
      !log.current.some((t) => t.who === 'You') &&
      current.current === 'live' &&
      reason &&
      !log.current.length
    ) {
      phaseTo('ready')
      allow(false)
      if (/denied/i.test(reason)) guide(true)
      else void loadAfterFailure(reason)
      return
    }
    edit(suggest(log.current))
    phaseTo('review')
    window.scrollTo(0, 0)
  }
  async function loadAfterFailure(reason: string) {
    const expected = latest.current + 1
    await load(mode)
    if (latest.current === expected && !started.current) warn(reason)
  }
  function fallback(reason: string) {
    run.current++
    session.current?.stop()
    session.current = null
    channelTo('text')
    current.current = 'text'
    mute(false)
    setStatus('Written interview')
    warn(reason)
  }
  function ask() {
    const i = pointer.current
    if (i >= questions.length) {
      end()
      return
    }
    const prompt = question(i, log.current)
    put({ id: 'q' + i, who: 'Ellis', text: prompt, final: true })
    if (current.current === 'browser')
      (session.current as Guide)?.ask(
        (i === 0 ? 'Hi. I’m Ellis, your AI interviewer at Webume. ' : '') + prompt,
      )
  }
  function answer(raw: string, skip = false) {
    if (!started.current) return
    const text = raw.trim()
    if (!skip && !text) return
    if (current.current === 'browser' && stopRequest(text)) {
      end()
      return
    }
    if (current.current === 'browser' && /^(?:repeat|say that again)[.?!]*$/i.test(text)) {
      ask()
      return
    }
    if (!skip && !/^skip[.?!]*$/i.test(text))
      put({
        id: 'a' + pointer.current,
        who: 'You',
        text,
        final: true,
        key: questions[pointer.current][0],
      })
    type('')
    lastTyped.current = ''
    pointer.current++
    ask()
  }
  function begin(c: Channel) {
    if (started.current || !snap || (c !== 'text' && !consent)) return
    started.current = true
    const key = ++run.current
    const valid = () => started.current && key === run.current
    warn('')
    log.current = []
    update([])
    tick(0)
    pointer.current = 0
    channelTo(c)
    current.current = c
    phaseTo('call')
    type('')
    lastTyped.current = ''
    confirmClear(false)
    setStatus(c === 'text' ? 'Written interview' : 'Connecting')
    if (c === 'live') {
      session.current = liveCall({
        state: (v) => {
          if (valid()) setStatus(v)
        },
        turn: (t) => {
          if (!valid()) return
          if (t.who === 'You' && t.final && stopRequest(t.text)) {
            end()
            return
          }
          put(t)
        },
        blocked: (b) => {
          if (valid()) block(b)
        },
        end: (s) => {
          if (valid()) end(s)
        },
      })
    } else {
      if (c === 'browser')
        session.current = guidedCall(
          (v) => {
            if (valid()) setStatus(v)
          },
          (v) => {
            if (valid()) answer(v)
          },
          (v) => {
            if (valid()) fallback(v)
          },
        )
      ask()
    }
  }
  const ready = snap?.voice === 'trial' || snap?.voice === 'live'
  const live = ready && !manual
  const enabled = live || browser
  const chapters = snap?.data.chapters || []
  const [savedId, record] = useState('')
  const [buildStory, chooseStory] = useState(false),
    [action, setAction] = useState(''),
    [resultText, setResultText] = useState('')
  async function save() {
    if (!snap || saving.current) return
    saving.current = true
    work(true)
    warn('')
    try {
      const cmd: Command = {
        type: 'interviewDraft',
        data: notes,
        ...(buildStory ? { career: { action, result: resultText } } : {}),
        ...(chapter ? { chapter } : { role, company }),
      }
      let result: Snapshot
      if (snap.local && process.env.NODE_ENV === 'development') {
        const prev = JSON.parse(sessionStorage.getItem('preview-' + mode) || 'null')
        if (prev && prev.version !== snap.version)
          throw Error('Workspace changed. Refresh the chapter list below.')
        result = {
          data: transition(snap.data, cmd, { mode }),
          version: snap.version + 1,
          local: true,
        }
        sessionStorage.setItem('preview-' + mode, JSON.stringify(result))
      } else result = await post({ mode, cmd, version: snap.version })
      record(result.data.cases[0].id)
      setSnap({ ...result, voice: snap.voice })
      select(result.data.cases[0].chapter)
      try {
        localStorage.setItem('webume-mode', mode)
      } catch {}
      log.current = []
      update([])
      phaseTo('saved')
      window.scrollTo(0, 0)
    } catch (e) {
      warn((e as Error).message || 'No confirmation received. Check the vault before saving again.')
    } finally {
      saving.current = false
      work(false)
    }
  }
  function reset() {
    stop()
    log.current = []
    update([])
    type('')
    confirmClear(false)
    allow(false)
    warn('')
    setRole('')
    setCompany('')
    chooseStory(false)
    setAction('')
    setResultText('')
    edit(suggest([]))
    phaseTo('ready')
    window.scrollTo(0, 0)
    void load(mode)
  }
  const review = phase === 'review'
  const prompts = turns.filter((t) => t.who === 'Ellis')
  const latestQuestion = prompts.at(-1)?.text
  return (
    <div className="interview-room">
      <header>
        <div className="wrap top">
          <a className="brand" href={snap || error ? '/?mode=' + mode : undefined}>
            <span className="webume-logo" aria-hidden />
            Webume
          </a>
          <span className="ir-tag">
            <AudioLines /> Interview room
          </span>
          <a className="link" href={snap || error ? '/?mode=' + mode : undefined}>
            Back to studio
          </a>
        </div>
      </header>
      <main className="ir-main">
        {phase === 'ready' && (
          <section className="ir-hero">
            <div className="ir-intro">
              <div className="eyebrow">Legacy Intelligence</div>
              <h1>
                Tell the story <br />
                behind <em>your work.</em>
              </h1>
              <p>
                Pick one moment when your experience made a difference. Ellis, your AI interviewer,
                will help you put it into words.
              </p>
              <div className="ir-steps">
                <div>
                  <Headphones />
                  Talk at your own pace<span>Up to 12 minutes</span>
                </div>
                <div>
                  <PenLine />
                  Review your notes<span>Change or remove details</span>
                </div>
                <div>
                  <LockKeyhole />
                  Keep a private draft<span>You choose what to save</span>
                </div>
              </div>
            </div>
            <div className="ir-card panel">
              <div className="ir-window">
                <Wave talking={false} />
                <h2>
                  Meet <em>Ellis</em>
                </h2>
                <small>
                  {!snap
                    ? 'Checking workspace…'
                    : live
                      ? 'LiveKit · Talk.Elev8 voice'
                      : browser
                        ? 'Guided voice · Browser speech'
                        : 'Written interview · Voice unavailable'}
                </small>
              </div>
              <div className="ir-controls">
                <label className="ir-dest">
                  Workspace
                  <select
                    disabled={!snap}
                    value={mode}
                    onChange={(e) => load(e.target.value as Mode)}
                  >
                    <option value="personal">Personal</option>
                    <option value="sample">Sample</option>
                  </select>
                </label>
                {enabled && (
                  <label className="check ir-consent">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => allow(e.target.checked)}
                    />{' '}
                    <span>
                      {live
                        ? 'I agree to LiveKit, Deepgram, OpenAI and Cartesia processing my voice and words for this AI interview.'
                        : 'I agree to browser speech processing, which may send audio to my browser’s provider.'}
                    </span>
                  </label>
                )}
                {live && snap?.voice === 'trial' && (
                  <small>
                    One test call available. Requesting a connection uses it, even if the call
                    drops.
                  </small>
                )}
                {enabled ? (
                  <TalkButton
                    call={() => begin(live ? 'live' : 'browser')}
                    disabled={!snap || !consent}
                    live={live}
                  />
                ) : (
                  snap && (
                    <p className="hint">
                      Speech is unavailable here. The same questions are available in writing.
                    </p>
                  )
                )}
                {ready && browser && (
                  <button
                    className="link ir-text"
                    onClick={() => {
                      guide(!manual)
                      allow(false)
                    }}
                  >
                    {live ? 'Use guided questions' : 'Use live voice'}
                  </button>
                )}
                <button
                  className={enabled ? 'link ir-text' : 'btn ir-text'}
                  disabled={!snap}
                  onClick={() => begin('text')}
                >
                  <PenLine />
                  {enabled ? 'Type instead' : 'Start written interview'}
                </button>
                {!live && snap && (
                  <small>
                    {!ready ? 'Talk.Elev8 live voice is offline. ' : ''}
                    {browser ? 'Guided calls use scripted questions.' : ''}
                  </small>
                )}
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                {!snap && error && (
                  <button className="link" onClick={() => load(mode)}>
                    Reconnect
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
        {phase === 'call' && (
          <section className="ir-live panel">
            <div className="ir-line">
              <span className="eyebrow">
                {channel === 'live'
                  ? 'Talk.Elev8'
                  : channel === 'browser'
                    ? 'Guided call'
                    : 'Written interview'}
              </span>
              <span>{displayTime(time)} / 12:00</span>
            </div>
            <Wave talking={status === 'Ellis is speaking' && !muted} />
            <div role="status" className="ir-status">
              {muted ? 'Microphone muted' : status}
              {channel !== 'live' ? ' · ' + prompts.length + ' of ' + questions.length : ''}
            </div>
            <h2 aria-live="polite">
              {latestQuestion ||
                (status === 'Checking microphone'
                  ? 'Allow microphone access to begin.'
                  : status === 'Connected'
                    ? 'Ellis is here.'
                    : 'Connecting you with Ellis…')}
            </h2>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {blocked && (
              <button
                className="link"
                onClick={() =>
                  session.current
                    ?.resume()
                    .catch(() => warn('Enable audio playback in this browser.'))
                }
              >
                <Volume2 />
                Enable audio
              </button>
            )}
            {channel === 'text' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  answer(typed)
                }}
              >
                <label>
                  Your answer
                  <textarea
                    rows={4}
                    autoFocus
                    maxLength={3000}
                    value={typed}
                    onChange={(e) => {
                      type(e.target.value)
                      lastTyped.current = e.target.value
                    }}
                    placeholder="Tell it in your own words…"
                  />
                </label>
                <div className="ir-line">
                  <button
                    className="link"
                    type="button"
                    onClick={() => answer('', true)}
                    disabled={!!typed.trim()}
                  >
                    Skip question
                  </button>
                  <button className="btn" disabled={!typed.trim()}>
                    {pointer.current === questions.length - 1 ? 'Review notes' : 'Continue'}
                  </button>
                </div>
              </form>
            )}
            <div className="actions ir-buttons">
              {channel !== 'text' && (
                <button
                  type="button"
                  className="btn ghost"
                  disabled={
                    channel === 'live' && /Connecting|Checking|Calling|Waiting/.test(status)
                  }
                  onClick={async () => {
                    try {
                      await session.current?.mute(!muted)
                      mute(!muted)
                    } catch {
                      warn('Could not change the microphone. End the call to disconnect.')
                    }
                  }}
                >
                  {muted ? <Mic /> : <MicOff />}
                  {muted ? 'Unmute' : 'Mute'}
                </button>
              )}
              {channel === 'browser' && !muted && status !== 'Listening' && (
                <button className="btn ghost" onClick={() => (session.current as Guide)?.listen()}>
                  <Mic />
                  Speak now
                </button>
              )}
              <button type="button" className="btn ir-end" onClick={() => end('', typed)}>
                {channel === 'text' ? (
                  'Finish early'
                ) : (
                  <>
                    <PhoneOff />
                    End call
                  </>
                )}
              </button>
            </div>
            {channel === 'browser' && (
              <button className="link" onClick={() => fallback('')}>
                Continue by typing
              </button>
            )}
            {channel === 'live' && time >= 600 && (
              <small>Your interview ends in {displayTime(720 - time)}.</small>
            )}
            <div className="ir-lines" ref={entry} aria-label="Conversation">
              {turns.map((t, i) => (
                <p key={i}>
                  <b>{t.who}</b> {t.text}
                  {!t.final ? '…' : ''}
                </p>
              ))}
            </div>
          </section>
        )}
        {review && (
          <section className="ir-review">
            <div className="eyebrow">Review · {mode} workspace</div>
            <h1>
              In <em>your words.</em>
            </h1>
            <p>
              Check every detail. Only the fields you save will enter your knowledge vault. Skip
              anything you couldn’t verify.
            </p>
            <div className="ir-grid">
              <aside className="panel pad">
                <h2>Conversation</h2>
                <small>These notes are temporary. Copy any missing details into your draft.</small>
                <div className="ir-lines">
                  {turns.map((t, i) => (
                    <p key={i}>
                      <b>{t.who}</b> {t.text}
                      {!t.final ? ' (partial)' : ''}
                    </p>
                  ))}
                </div>
              </aside>
              <form
                className="panel pad"
                onSubmit={(e) => {
                  e.preventDefault()
                  save()
                }}
              >
                <h2>Private draft</h2>
                <label>
                  Career chapter
                  <select value={chapter} onChange={(e) => select(e.target.value)}>
                    {chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.role} · {c.company}
                      </option>
                    ))}
                    <option value="">Add a new chapter</option>
                  </select>
                </label>
                {!chapter && (
                  <small>
                    A new chapter adds its role and company to your employer profile. The interview
                    stays private.
                  </small>
                )}
                {!chapter && (
                  <div className="two">
                    <Field label="Role" value={role} on={setRole} max={130} required />
                    <Field label="Company" value={company} on={setCompany} max={140} required />
                  </div>
                )}
                {fields.map(([k, label, max]) => (
                  <Field
                    key={k}
                    label={label}
                    max={max}
                    large={max > 150}
                    value={notes[k]}
                    required={k === 'title'}
                    help={k === 'title' ? 'Use at least three characters.' : undefined}
                    on={(v) => edit({ ...notes, [k]: v })}
                  />
                ))}
                <div className="story-start">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={buildStory}
                      onChange={(e) => chooseStory(e.target.checked)}
                    />
                    Start a private career story with this case
                  </label>
                  <small>
                    Your title, observation and clue will start a separate draft. Add your part in
                    the story now or later. You choose whether employers see it.
                  </small>
                  {buildStory && (
                    <>
                      <Field
                        label="What I did"
                        value={action}
                        on={setAction}
                        large
                        max={1200}
                        placeholder="What did you personally decide or change?"
                      />
                      <Field
                        label="What changed"
                        value={resultText}
                        on={setResultText}
                        large
                        max={1200}
                        placeholder="What was different afterward?"
                      />
                    </>
                  )}
                </div>
                <small>
                  Review permission stays off. You can finish the case in the vault later.
                </small>
                {error && (
                  <div className="error" role="alert">
                    {error}{' '}
                    <button type="button" className="link" onClick={() => load(mode)}>
                      Refresh chapter list
                    </button>
                  </div>
                )}
                <div className="ir-line">
                  <button
                    type="button"
                    disabled={busy}
                    className="link"
                    onClick={() => confirmClear(!askClear)}
                  >
                    {askClear ? 'Cancel' : 'Discard'}
                  </button>
                  {askClear ? (
                    <button type="button" className="btn ir-end" onClick={reset}>
                      Discard notes
                    </button>
                  ) : (
                    <button
                      className="btn"
                      disabled={!snap || busy || notes.title.trim().length < 3}
                    >
                      {busy ? 'Saving…' : 'Save private draft'}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </section>
        )}
        {phase === 'saved' && (
          <section className="ir-live ir-saved panel">
            <Check className="ir-tick" />
            <div className="eyebrow">Saved · {mode}</div>
            <h1>{snap?.data.cases.find((c) => c.id === savedId)?.title}</h1>
            <p>
              Your case is private in the knowledge vault.{' '}
              {buildStory
                ? 'Your career story is saved separately. Review it before you include it in your Webume.'
                : 'Turn your interview into a career story, or finish the case for expert review.'}
            </p>
            <div className="actions ir-buttons">
              <a className="btn" href={storyUrl(mode, savedId)}>
                <PenLine />
                {buildStory ? 'Open career story' : 'Create career story'}
              </a>
              <a className="btn ghost ir-vault" href={'/?mode=' + mode + '#vault'}>
                <BookOpen />
                Open knowledge vault
              </a>
              <button className="btn ghost" onClick={reset}>
                <RotateCcw />
                New interview
              </button>
            </div>
          </section>
        )}
      </main>
      <footer className="wrap">
        <span>
          <LockKeyhole size={16} />
          {snap?.local ? 'Local preview · This tab only' : 'Webume does not save call audio.'}
        </span>
        <span>Keep names and confidential details out of the conversation.</span>
      </footer>
    </div>
  )
}
