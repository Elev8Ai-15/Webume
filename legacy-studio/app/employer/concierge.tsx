'use client'
import { useEffect, useRef, useState } from 'react'
import {
  BookOpenText,
  Mic,
  Volume2,
  Square,
  MessagesSquare,
  RotateCcw,
  Info,
  SendHorizontal,
  History,
} from 'lucide-react'
import type { EmployerCopy } from '@/domain/stories'
import type { Passage } from '@/domain/career-guide'
import { converse, prompts, type Turn } from '@/domain/concierge'
import {
  dictate,
  localVoice,
  readAloud,
  readyDictation,
  readyModel,
  semanticMatch,
  spokenAnswer,
  type DeviceModel,
  type DeviceWindow,
  type Dictation,
} from '@/domain/concierge-device'

export type Verify = (signal: AbortSignal) => Promise<boolean>
type Props = { copy: EmployerCopy; visit: (source: Passage) => void; verify?: Verify }
type Device = { model?: DeviceModel; mic?: Dictation; voice?: SpeechSynthesisVoice }
type Status = 'idle' | 'checking' | 'thinking' | 'listening' | 'speaking'
const limit = 8

// Check installed capabilities only. No downloads or microphone prompts on load.
function useDevice() {
  const [device, configure] = useState<Device>({})
  useEffect(() => {
    const host = window as DeviceWindow
    let disposed = false
    const update = (next: Partial<Device>) => {
      if (!disposed) configure((d) => ({ ...d, ...next }))
    }
    const voices = () => {
      try {
        update({ voice: localVoice(host.speechSynthesis) })
      } catch {
        update({ voice: undefined })
      }
    }
    void readyModel(host.LanguageModel).then((model) => update({ model }))
    void readyDictation(host.SpeechRecognition ?? host.webkitSpeechRecognition).then((mic) =>
      update({ mic }),
    )
    queueMicrotask(voices)
    host.speechSynthesis?.addEventListener?.('voiceschanged', voices)
    return () => {
      disposed = true
      host.speechSynthesis?.removeEventListener?.('voiceschanged', voices)
    }
  }, [])
  return device
}
function Sources({ turn, copy, visit }: Pick<Props, 'copy' | 'visit'> & { turn: Turn }) {
  return (
    <>
      <p className="cc-lead">{turn.lead}</p>
      {turn.sources.map((p, k) => {
        const role = p.chapter === null ? null : copy.chapters[p.chapter]
        return (
          <div className="cg-quote" key={k}>
            <small>
              {role && role.company + ' · '}
              {p.label}
            </small>
            <blockquote>{p.text}</blockquote>
            <button className="link" onClick={() => visit(p)}>
              <BookOpenText size={15} />
              View {role?.role ?? 'profile'}
            </button>
          </div>
        )
      })}
    </>
  )
}
export default function Concierge({ copy, visit, verify }: Props) {
  const device = useDevice()
  const [draft, write] = useState(''),
    [history, remember] = useState<Turn[]>([]),
    [state, change] = useState<Status>('idle'),
    [notice, notify] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const current = history.at(-1)
  const ongoing = useRef<AbortController | null>(null)
  const audio = useRef<(() => void) | null>(null)
  const active = state !== 'idle'
  const pending = state === 'checking' || state === 'thinking'
  function stop() {
    ongoing.current?.abort()
    ongoing.current = null
    const halt = audio.current
    audio.current = null
    halt?.()
  }
  useEffect(() => {
    function hide() {
      if (document.visibilityState === 'visible') return
      stop()
      change('idle')
      notify('')
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', stop)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', stop)
    }
  }, [])
  function cancel() {
    stop()
    change('idle')
    notify('')
  }
  function begin(status: Status) {
    stop()
    const controller = new AbortController()
    ongoing.current = controller
    change(status)
    notify('')
    return controller.signal
  }
  async function check(signal: AbortSignal) {
    return !signal.aborted && (!verify || (await verify(signal))) && !signal.aborted
  }
  function submit(text: string) {
    const q = text.trim().slice(0, 240)
    if (!q || active) return
    const signal = begin('checking')
    void check(signal).then((valid) => {
      if (!valid) return
      const answer = converse(copy, q, current)
      remember((prev) => [...prev.slice(1 - limit), answer])
      write('')
      change('idle')
      input.current?.focus({ preventScroll: true })
    })
  }
  async function related() {
    if (active || !current || !device.model) return
    const signal = begin('thinking')
    const limited = AbortSignal.any([signal, AbortSignal.timeout(12000)])
    const fallback = () => current
    const result = await Promise.race([
      semanticMatch(device.model, copy, current, history.at(-2), limited).catch(fallback),
      new Promise<Turn>((resolve) =>
        limited.addEventListener('abort', () => resolve(current), { once: true }),
      ),
    ])
    if (!(await check(signal))) return
    if (result.method === 'device') remember((prev) => [...prev.slice(0, -1), result])
    else notify('No additional source found. Try a skill or company from the timeline.')
    change('idle')
  }
  function listen() {
    if (!device.mic || active) return
    const signal = begin('listening')
    try {
      audio.current = dictate(device.mic, (text, error) => {
        if (signal.aborted) return
        change('idle')
        if (text) {
          const combined = (draft + ' ' + text).trim()
          write(combined.slice(0, 240))
          notify(
            combined.length > 240
              ? 'Kept the first 240 characters. Review before asking.'
              : 'Review the question, then press Ask.',
          )
          input.current?.focus()
        } else notify(error)
      })
    } catch {
      change('idle')
      notify('On-device dictation is unavailable. Type your question instead.')
    }
  }
  async function speak() {
    if (!device.voice || !current || active) return
    const signal = begin('checking')
    if (!(await check(signal))) return
    change('speaking')
    try {
      audio.current = readAloud(
        window.speechSynthesis,
        device.voice,
        spokenAnswer(copy, current),
        (error) => {
          if (!signal.aborted) {
            change('idle')
            notify(error)
          }
        },
      )
    } catch {
      change('idle')
      notify('Your device voice is busy or unavailable.')
    }
  }
  function clear() {
    cancel()
    remember([])
    write('')
    input.current?.focus()
  }
  const suggestions = current?.follow.length ? current.follow : prompts(copy)
  return (
    <section className="cg-guide cc" aria-label="AI career concierge">
      <div className="cc-row">
        <span className="cc-kicker">
          <MessagesSquare size={19} />
          Webume AI
        </span>
        {(current || draft) && (
          <button onClick={clear} className="link" aria-label="Clear question">
            <RotateCcw size={14} />
            Clear chat
          </button>
        )}
      </div>
      <h2>Career concierge</h2>
      <p>
        I’m an AI guide to this profile. Ask about a role, then follow up on the work or results.
      </p>
      {history.length > 1 && (
        <details key={history.length} className="cc-past">
          <summary>
            <History size={15} /> Earlier questions ({history.length - 1})
          </summary>
          {history.slice(0, -1).map((turn, i) => (
            <div key={i} className="cc-turn">
              <b>{turn.question}</b>
              <Sources copy={copy} turn={turn} visit={visit} />
            </div>
          ))}
        </details>
      )}
      <div aria-live="polite" aria-atomic="true">
        {current && (
          <div className="cg-answer">
            <div className="cc-row">
              <b>{current.question}</b>
              {device.voice && state !== 'speaking' && (
                <button
                  className="link"
                  disabled={active}
                  onClick={speak}
                  aria-label="Read answer aloud"
                >
                  <Volume2 size={18} />
                  Listen
                </button>
              )}
              {state === 'speaking' && (
                <button className="link" onClick={cancel}>
                  <Square size={15} />
                  Stop reading
                </button>
              )}
            </div>
            <Sources turn={current} copy={copy} visit={visit} />
            {current.method === 'missing' &&
              current.lead.startsWith('No clear match') &&
              device.model && (
                <button className="link" disabled={active} onClick={related}>
                  Try the on-device language model
                </button>
              )}
          </div>
        )}
      </div>
      <form
        aria-busy={pending}
        onSubmit={(e) => {
          e.preventDefault()
          submit(draft)
        }}
      >
        <input
          ref={input}
          aria-label="Career question"
          value={draft}
          placeholder={current ? 'Ask a follow-up…' : 'Ask about a skill or result…'}
          maxLength={240}
          autoComplete="off"
          spellCheck={false}
          readOnly={active}
          onChange={(e) => {
            notify('')
            write(e.target.value)
          }}
        />
        <button type="submit" disabled={active || !draft.trim()} aria-label="Ask question">
          <SendHorizontal size={18} />
        </button>
      </form>
      <div className="cc-row cc-utility">
        {device.mic &&
          (state === 'listening' ? (
            <button className="link" onClick={cancel}>
              <Square size={15} />
              Cancel dictation
            </button>
          ) : (
            <button className="link" disabled={active || draft.length >= 240} onClick={listen}>
              <Mic size={16} />
              Dictate
            </button>
          ))}
        <span>Questions stay in this tab</span>
        {pending && (
          <button className="link" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      <small role="status">
        {state === 'listening'
          ? 'Listening for one question…'
          : state === 'thinking'
            ? 'Checking related wording on this device…'
            : state === 'checking'
              ? 'Checking access…'
              : notice}
      </small>
      <div className="cg-prompts">
        {suggestions.map((q, i) => (
          <button key={i} disabled={active} onClick={() => submit(q)}>
            {q}
          </button>
        ))}
      </div>
      <details className="cc-about">
        <summary>
          <Info size={15} />
          Privacy & voice
        </summary>
        <small>
          The guide matches questions to selected passages. It keeps the last eight exchanges here
          until you clear or leave. It can miss a match. Check the linked sources.
        </small>
        <small>
          {device.mic
            ? 'Dictation uses an installed English language pack. You can edit the text before asking.'
            : 'On-device English dictation is unavailable here. You can type your question.'}{' '}
          {device.voice
            ? 'Listen uses a local English voice.'
            : 'No local English voice is available for playback.'}
        </small>
        {device.model && (
          <small>
            When there’s no clear match, you can ask your device’s language model to select a
            related excerpt.
          </small>
        )}
      </details>
    </section>
  )
}
