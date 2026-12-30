'use client'
import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { Interest } from '@/domain/activity'
import Explore from './explore'

type Props = Omit<React.ComponentProps<typeof Explore>, 'onInterest'> & {
  path?: string
  epoch?: string
}
type Message =
  | { action: 'begin'; visit: string; consent: true }
  | ({ action: 'explore'; visit: string } & Interest)
  | { action: 'erase'; confirm: true }

export default function Reading({ path, epoch, ...props }: Props) {
  const [sharing, setSharing] = useState(false)
  const [privateView, stayPrivate] = useState(false)
  const [confirm, ask] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, report] = useState('')
  const session = useRef('')
  const sent = useRef(new Set<string>())
  const queue = useRef(Promise.resolve())
  const active = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    return () => controller.abort()
  }, [])
  if (!path || !epoch) return <Explore {...props} />
  async function send(payload: Message) {
    const signal = active.current?.signal
    if (!signal || signal.aborted) return false
    try {
      const res = await fetch('/api/reader', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'reader' },
        body: JSON.stringify({ path, epoch, ...payload }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      })
      return res.ok && ((await res.json()) as { ok?: boolean }).ok === true && !signal.aborted
    } catch {
      return false
    }
  }
  async function begin() {
    if (busy) return
    setBusy(true)
    if (!session.current) {
      sent.current.clear()
      session.current = crypto.randomUUID()
    }
    const ok = await send({ action: 'begin', consent: true, visit: session.current })
    setSharing(ok)
    report(ok ? '' : 'Sharing could not be confirmed. No further activity will be sent.')
    setBusy(false)
  }
  function record(item: Interest) {
    if (!sharing || confirm || busy || document.visibilityState !== 'visible') return
    const key = item.kind + item.index
    if (sent.current.has(key)) return
    sent.current.add(key)
    const visit = session.current
    queue.current = queue.current.then(async () => {
      if (!visit || visit !== session.current || active.current?.signal.aborted) return
      if (!(await send({ action: 'explore', visit, ...item })) && visit === session.current) {
        session.current = ''
        setSharing(false)
        report('Sharing paused. Some activity may not have been saved.')
      }
    })
  }
  async function erase() {
    if (busy) return
    setBusy(true)
    session.current = ''
    setSharing(false)
    const ok = await send({ action: 'erase', confirm: true })
    if (ok) {
      ask(false)
      stayPrivate(true)
    }
    report(
      ok
        ? 'Shared activity erased. Browsing privately.'
        : 'Sharing stopped here. Deletion could not be confirmed. Try again.',
    )
    setBusy(false)
  }
  return (
    <>
      <section className="ia-choice" aria-label="Activity privacy">
        <div className="cg-width">
          <ShieldCheck aria-hidden size={22} />
          <div>
            <strong>
              {confirm
                ? 'Erase all shared activity for this link?'
                : sharing
                  ? 'Sharing this visit'
                  : privateView
                    ? 'Browsing privately'
                    : 'Share activity with the candidate?'}
            </strong>
            {confirm ? (
              <p>
                This removes all your shared visits, roles and skills for this link. You can still
                read the profile.
              </p>
            ) : sharing ? (
              <p>
                The candidate sees this visit and selections by link. Sharing stops when you hide or
                close the profile.
              </p>
            ) : (
              !privateView && (
                <p>
                  Optional. The candidate can see your visit day, roles you open and skills you
                  select for this invitation. They know who received the link. Questions and audio
                  stay private. You can erase activity here.
                </p>
              )
            )}
            <span role="status">{notice}</span>
          </div>
          <div className="actions" aria-busy={busy}>
            {confirm ? (
              <>
                <button className="btn ghost" disabled={busy} onClick={erase}>
                  Erase activity
                </button>
                <button className="link" disabled={busy} onClick={() => ask(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                {!sharing && !privateView && (
                  <>
                    <button className="btn ghost" disabled={busy} onClick={() => stayPrivate(true)}>
                      Keep private
                    </button>
                    <button className="link" disabled={busy} onClick={begin}>
                      Share this visit
                    </button>
                  </>
                )}
                <button className="link" disabled={busy} onClick={() => ask(true)}>
                  {sharing ? 'Stop and erase' : 'Erase past activity'}
                </button>
              </>
            )}
          </div>
        </div>
      </section>
      <Explore {...props} onInterest={sharing ? record : undefined} />
    </>
  )
}
