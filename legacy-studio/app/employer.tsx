'use client'
import { useState, useEffect, useRef, useEffectEvent } from 'react'
import { Download, Printer } from 'lucide-react'
import { sample, empty, type Mode } from '@/domain/studio'
import { employerCopy, type EmployerCopy } from '@/domain/stories'
import { Portfolio, exportPage } from './career'

// Check the exact employer projection before printing or downloading. Another
// tab may have hidden a story since this dialog was opened.
export function EmployerView({ mode, local }: { mode: Mode; local?: boolean }) {
  const [copy, setCopy] = useState<EmployerCopy>(),
    [busy, setBusy] = useState(true),
    [message, setMessage] = useState('')
  const seq = useRef(0)
  async function verify(action?: 'print' | 'file') {
    const request = ++seq.current
    setBusy(true)
    try {
      let latest: EmployerCopy
      if (local && process.env.NODE_ENV === 'development') {
        const cache = JSON.parse(sessionStorage.getItem('preview-' + mode) || 'null')
        latest = employerCopy(cache?.data || (mode === 'sample' ? sample() : empty()))
      } else {
        const response = await fetch('/api/studio?mode=' + mode + '&view=employer', {
          cache: 'no-store',
        })
        if (!response.ok) throw Error()
        latest = await response.json()
      }
      if (request !== seq.current) return
      if (action && copy && JSON.stringify(copy) === JSON.stringify(latest)) {
        if (action === 'print') window.print()
        else exportPage()
        setMessage('')
      } else {
        setCopy(latest)
        setMessage(
          action ? 'Your Webume changed. Check the updated preview before exporting again.' : '',
        )
      }
    } catch {
      if (request === seq.current) {
        setCopy(undefined)
        setMessage('Could not verify the latest employer view. Reconnect before exporting.')
      }
    } finally {
      if (request === seq.current) setBusy(false)
    }
  }
  const refresh = useEffectEvent(() => verify())
  const invalidate = useEffectEvent(() => {
    seq.current++
  })
  useEffect(() => {
    let disposed = false
    queueMicrotask(() => {
      if (!disposed) void refresh()
    })
    function revisit() {
      if (document.visibilityState === 'visible') void refresh()
      else {
        seq.current++
        setCopy(undefined)
      }
    }
    document.addEventListener('visibilitychange', revisit)
    return () => {
      disposed = true
      invalidate()
      document.removeEventListener('visibilitychange', revisit)
    }
  }, [mode, local])
  return (
    <>
      <div className="actions noPrint">
        {copy ? (
          <>
            <button className="btn" disabled={busy} onClick={() => verify('print')}>
              <Printer />
              Print or save PDF
            </button>
            <button className="btn ghost" disabled={busy} onClick={() => verify('file')}>
              <Download />
              Save web profile
            </button>
            <a className="link" href={'/employer?mode=' + mode}>
              Interactive employer profile
            </a>
          </>
        ) : busy ? (
          <small role="status">Checking your latest Webume…</small>
        ) : (
          <button className="link" onClick={() => verify()}>
            Retry
          </button>
        )}
      </div>
      {message && (
        <p role="alert" className="notice noPrint">
          {message}
        </p>
      )}
      {copy && (
        <>
          <p className="noPrint hint">
            Check your profile, roles and included stories before sharing a copy. Previous downloads
            won’t update.
          </p>
          <Portfolio db={copy} example={mode === 'sample'} />
        </>
      )}
    </>
  )
}
