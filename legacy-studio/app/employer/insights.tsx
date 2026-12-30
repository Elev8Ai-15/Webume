'use client'
import { useEffect, useMemo, useState } from 'react'
import { ChartNoAxesColumn, ShieldCheck, RefreshCw, ChevronDown } from 'lucide-react'
import {
  combine,
  dayMs,
  sampleReports,
  utcDay,
  type Count,
  type LinkReport,
} from '@/domain/activity'
import { initialSelection, project, type Source } from '@/domain/profile-links'

function Rankings({ title, rows, total }: { title: string; rows: Count[]; total: number }) {
  const [all, expand] = useState(false)
  return (
    <section className="ia-rank">
      <h2>{title}</h2>
      {!rows.length && <p>No selections shared yet.</p>}
      <ol>
        {rows.slice(0, all ? undefined : 5).map((row) => (
          <li key={row.name}>
            <span>{row.name}</span>
            <b>
              {row.count}
              <span className="ia-sr"> of {total} visits</span>
            </b>
            <div aria-hidden>
              <i style={{ width: (100 * row.count) / total + '%' }} />
            </div>
          </li>
        ))}
      </ol>
      {rows.length > 5 && (
        <button className="link" aria-expanded={all} onClick={() => expand(!all)}>
          {all ? 'Show fewer' : 'Show all ' + rows.length} {title.toLowerCase()}
        </button>
      )}
    </section>
  )
}
const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
function Week({ days, now }: { days: Count[]; now: number }) {
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = now - (6 - i) * dayMs
    return { date, count: days.find((d) => d.name === utcDay(date))?.count ?? 0 }
  })
  const peak = Math.max(1, ...week.map((d) => d.count))
  return (
    <section className="ia-week">
      <div>
        <h2>Last 7 days</h2>
        <span>Visits · UTC</span>
      </div>
      <ol>
        {week.map(({ date, count }) => (
          <li key={utcDay(date)}>
            <div>
              <b>{count}</b>
              <i style={{ height: Math.max(2, (65 * count) / peak) }} />
            </div>
            <time dateTime={utcDay(date)}>{shortDate(date)}</time>
          </li>
        ))}
      </ol>
    </section>
  )
}

type Props = {
  sample: boolean
  source: Source
  back: () => void
  request: <T>(body: Record<string, unknown>, signal?: AbortSignal) => Promise<T>
}
export default function Insights({ sample, source, back, request }: Props) {
  const [stamp, tick] = useState(() => Date.now())
  const [version, reload] = useState(0)
  const [remote, receive] = useState<LinkReport[]>([])
  const [path, choose] = useState('')
  const [busy, wait] = useState(!sample)
  const [error, warn] = useState('')
  const [confirm, ask] = useState(false)
  const [status, tell] = useState('')
  const examples = useMemo(
    () => (sample ? sampleReports(project(source, initialSelection(source)), stamp) : []),
    [sample, source, stamp],
  )
  useEffect(() => {
    if (sample) return
    const controller = new AbortController()
    const { signal } = controller
    void request<LinkReport[]>({ action: 'insights' }, signal)
      .then((rows) => {
        if (signal.aborted) return
        receive(rows)
        tick(Date.now())
        tell(version ? 'Insights refreshed.' : '')
      })
      .catch(() => {
        if (!signal.aborted) warn('Could not load activity. Refresh to try again.')
      })
      .finally(() => {
        if (!signal.aborted) wait(false)
      })
    return () => controller.abort()
  }, [request, sample, version])
  const rows = (sample ? examples : remote).filter((r) => r.expires > stamp)
  const selected = rows.find((r) => r.path === path)
  const current = selected ? [selected] : rows
  const result = combine(current)
  const until = Math.min((Math.floor(stamp / dayMs) + 1) * dayMs, ...rows.map((r) => r.expires))
  useEffect(() => {
    const timer = window.setTimeout(() => tick(Date.now()), Math.max(1, until - Date.now()))
    const check = () => {
      if (document.visibilityState !== 'visible') return
      tick(Date.now())
      if (!sample && !busy && !confirm) {
        wait(true)
        warn('')
        tell('')
        reload((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [until, sample, busy, confirm])
  async function disable() {
    if (!selected || sample || busy) return
    wait(true)
    warn('')
    tell('')
    try {
      const next = await request<LinkReport[]>({
        action: 'disableInsights',
        path: selected.path,
        confirm: true,
      })
      receive(next)
      choose('')
      tell('Activity erased and sharing disabled. The profile link still works.')
    } catch {
      warn('Could not confirm deletion. Refresh to check the link.')
    } finally {
      ask(false)
      wait(false)
    }
  }
  function refresh() {
    warn('')
    tell('')
    ask(false)
    wait(true)
    reload((n) => n + 1)
  }
  return (
    <main className="cg ia">
      <div className="cg-bar cg-width">
        <button className="link" onClick={back} disabled={busy}>
          Back to profile
        </button>
        <span className="cg-status">
          <ShieldCheck size={17} />
          {sample ? 'Sample · Illustrative data' : 'Private · Only you'}
        </span>
        {sample ? (
          <a className="link" href="/employer?mode=personal&insights=1">
            My insights
          </a>
        ) : (
          <button className="link" onClick={refresh} disabled={busy}>
            <RefreshCw size={16} /> Refresh insights
          </button>
        )}
      </div>
      <div className="cg-hero">
        <div className="cg-width">
          <span className="cg-eyebrow">Employer insights</span>
          <h1>
            What readers <em>explore</em>
          </h1>
          <p>
            {sample
              ? 'See how three fictional invitations compare. These visits are examples.'
              : 'Only visits that employers chose to share on active links appear here.'}
          </p>
        </div>
      </div>
      <div className="cg-width ia-content" aria-busy={busy}>
        <div role="status" className="gold">
          {busy ? 'Checking shared visits…' : status}
        </div>
        {error && <p role="alert">{error}</p>}
        {!busy &&
          !error &&
          (rows.length ? (
            <>
              <div className="ia-scope">
                <label>
                  Invitation
                  <span>
                    <select
                      aria-label="Invitation filter"
                      value={selected?.path ?? ''}
                      onChange={(e) => {
                        choose(e.target.value)
                        ask(false)
                        tell('')
                      }}
                    >
                      <option value="">All active invitations ({rows.length})</option>
                      {rows.map((r) => (
                        <option key={r.path} value={r.path}>
                          {r.recipient}
                          {sample ? '' : ' · ' + r.path.slice(-6)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={17} />
                  </span>
                </label>
                <p>
                  {selected
                    ? 'Expires ' + shortDate(selected.expires) + ' UTC'
                    : 'Includes links that offer activity sharing'}
                </p>
              </div>
              <div className="ia-summary">
                <dl>
                  <div>
                    <dt>Shared visits</dt>
                    <dd>{result.visits}</dd>
                  </div>
                  <div>
                    <dt>Visits with a selection</dt>
                    <dd>{result.explored}</dd>
                  </div>
                  <div>
                    <dt>Links with visits</dt>
                    <dd>
                      {current.filter((r) => r.visits).length} <span>of {current.length}</span>
                    </dd>
                  </div>
                </dl>
                <Week days={result.days} now={stamp} />
              </div>
              {result.visits ? (
                <>
                  <div className="ia-boards">
                    <Rankings
                      key={'r' + path}
                      title="Roles opened"
                      rows={result.roles}
                      total={result.visits}
                    />
                    <Rankings
                      key={'s' + path}
                      title="Skills selected"
                      rows={result.skills}
                      total={result.visits}
                    />
                  </div>
                  <p>
                    Each item counts once per shared visit. Opening a role from an answer counts
                    too. The role shown automatically on arrival doesn’t count.
                  </p>
                </>
              ) : (
                <p>
                  No shared visits yet. Employers can read privately, so a zero here doesn’t tell
                  you whether they opened the link.
                </p>
              )}
              <div className="ia-policy">
                <ShieldCheck size={22} />
                <div>
                  <h2>About these counts</h2>
                  <p>
                    One visit starts each time a reader agrees to share. Totals cover the lifetime
                    of active links. One person may share several visits. These counts can’t
                    establish hiring intent. Questions and audio aren’t included.
                  </p>
                  {!sample &&
                    (!selected ? (
                      <p>Choose an invitation above to turn off sharing and erase its activity.</p>
                    ) : confirm ? (
                      <>
                        <p>
                          Erase all activity for {selected.recipient} and permanently disable
                          sharing on this link? They can still view the profile.
                        </p>
                        <div className="actions">
                          <button className="btn ghost" onClick={disable}>
                            Confirm and erase
                          </button>
                          <button className="link" onClick={() => ask(false)}>
                            Cancel
                          </button>
                        </div>
                      </>
                    ) : (
                      <button className="link" onClick={() => ask(true)}>
                        Turn off and erase activity
                      </button>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <section className="ia-empty">
              <ChartNoAxesColumn size={31} />
              <h2>No invitations with activity sharing</h2>
              <p>
                When creating a new private link, choose “Offer optional activity sharing”. Your
                recipient decides whether to share. Existing links stay private.
              </p>
              <div className="actions">
                <button className="btn" onClick={back}>
                  Return to profile
                </button>
                <a className="link" href="/employer?mode=sample&insights=1">
                  See example insights
                </a>
              </div>
            </section>
          ))}
      </div>
    </main>
  )
}
