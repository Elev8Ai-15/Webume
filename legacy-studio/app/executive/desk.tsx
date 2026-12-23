'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Download, RefreshCw } from 'lucide-react'
import type { ExecutiveInput, ExecutiveSnapshot, WindowDays } from '@/domain/executive'
import type { Mode } from '@/domain/studio'
import { date, dollars } from '../shared'
import { Indicators, link, Trend, Priorities, Performance } from './overview'
import { Accounts } from './accounts'
import { exportExecutive } from './report'

export default function ExecutiveDesk() {
  const [mode, route] = useState<Mode>('personal')
  const [data, set] = useState<ExecutiveSnapshot>()
  const [days, period] = useState<WindowDays>(30)
  const [error, warn] = useState('')
  const [busy, wait] = useState(true)
  const [message, say] = useState('')
  const lock = useRef(false)
  const load = useCallback(async (input: ExecutiveInput) => {
    if (lock.current) return
    lock.current = true
    route(input.mode)
    wait(true)
    warn('')
    say('')
    try {
      let response = await fetch('/api/executive', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'executive' },
        body: JSON.stringify(input),
      })
      if (
        response.status === 401 &&
        input.mode === 'sample' &&
        process.env.NODE_ENV === 'development'
      )
        response = await (await import('./preview')).preview(input)
      const snapshot = (await response.json()) as ExecutiveSnapshot & { message?: string }
      if (!response.ok || snapshot.mode !== input.mode) {
        set(undefined)
        warn(snapshot.message ?? 'Refresh to confirm the latest activity.')
        return
      }
      set(snapshot)
      if (input.cmd) say('Fictional customers saved to Sample. Open any desk below to continue.')
    } catch {
      set(undefined)
      warn('Could not verify the current workspace. Refresh before using these figures.')
    } finally {
      lock.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let stopped = false
    queueMicrotask(() => {
      if (!stopped)
        void load({
          mode:
            new URLSearchParams(location.search).get('mode') === 'sample' ? 'sample' : 'personal',
        })
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      stopped = true
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const demo = mode === 'sample'
  const refresh = () => void load({ mode })
  const m = data?.totals
  return (
    <div className="partner ex">
      <header>
        <div className="wrap top">
          <a href={'/?mode=' + mode} className="brand">
            <span aria-hidden className="p-logo" />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={'/beta?mode=' + mode}>
              Private beta
            </a>
            <a
              className="btn ghost"
              href={demo ? '/executive?mode=personal' : '/executive?mode=sample'}
            >
              {demo ? 'Personal' : 'Try sample'}
            </a>
            <button
              className="link"
              aria-label="Refresh dashboard"
              onClick={refresh}
              disabled={busy}
            >
              <RefreshCw />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="ex-line ex-title">
          <div>
            <div className="eyebrow">
              {demo ? 'Sample · Fictional records' : 'Personal · Owner view'} · Test payments only
            </div>
            <h1>
              Executive <em>Command Center</em>
            </h1>
            {data && (
              <small>
                All-time activity and current status · {date(data.at)} at{' '}
                {new Date(data.at).toISOString().slice(11, 16)} UTC · USD
              </small>
            )}
          </div>
          {data && (
            <button
              className="btn ghost"
              disabled={busy}
              onClick={() => {
                exportExecutive(data, days)
                say(
                  'Summary prepared with the ' +
                    days +
                    '-day chart. Organization names and private notes are excluded.',
                )
              }}
            >
              <Download />
              Export summary
            </button>
          )}
        </div>
        {error && (
          <div role="alert" className="error">
            {error}{' '}
            <button className="link" disabled={busy} onClick={refresh}>
              Retry dashboard
            </button>
          </div>
        )}
        <div role="status" className="ex-message">
          {busy ? 'Checking the latest records…' : message}
        </div>
        {data && m && (
          <>
            {data.additions.length > 0 && (
              <section className="ex-demo ex-line">
                <div>
                  <b>Explore a working portfolio</b>
                  <small>
                    Add to Sample · {data.additions.join(', ')}. Existing records stay in place.
                  </small>
                </div>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void load({
                      mode,
                      version: data.version,
                      cmd: { type: 'walkthrough', confirm: true },
                    })
                  }
                >
                  Add sample customers
                </button>
              </section>
            )}
            {!data.teams.length && !data.additions.length && (
              <section className="ex-card">
                <h2>Start with a customer</h2>
                <p>Your portfolio will update as you add organizations and record test payments.</p>
                <div className="actions">
                  <a className="btn" href={link(data, 'revenue') + '&setup=1'}>
                    New customer
                  </a>
                  <a className="link" href={link(data, 'plans')}>
                    Review sales requests <ArrowUpRight />
                  </a>
                </div>
              </section>
            )}
            <Indicators data={data} />
            <div className="ex-two">
              <Trend data={data} days={days} onChange={period} />
              <Priorities data={data} />
            </div>
            <section className="ex-balance ex-line">
              <div>
                <h2>{dollars(m.net)} before other costs</h2>
                <small>
                  Collected less refunds, distributed royalties and ready credits. Held credits are
                  excluded.
                </small>
              </div>
              <a className="link" href={link(data, 'revenue') + '&tab=reports'}>
                {dollars(m.pending)} in open invoices <ArrowUpRight />
              </a>
            </section>
            <Performance data={data} />
            {data.teams.length > 0 && <Accounts data={data} />}
            <div className="actions ex-links">
              <a className="link" href={'/?mode=' + mode}>
                Back to studio
              </a>
              <a className="link" href={link(data, 'launch')}>
                Launch checks
              </a>
              <a className="link" href={link(data, 'access')}>
                Pilot access
              </a>
              <a className="link" href={link(data, 'partners')}>
                Organizations
              </a>
              <a className="link" href={link(data, 'revenue')}>
                Revenue
              </a>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
