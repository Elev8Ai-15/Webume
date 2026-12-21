'use client'
import { useState, useCallback, useRef, useEffect } from 'react'
import {
  CircleCheck,
  CircleDashed,
  Activity,
  RefreshCw,
  ShieldCheck,
  CircleAlert,
  ListChecks,
  Users,
  Play,
  ChevronDown,
} from 'lucide-react'
import { currency } from '../shared'
import type { LaunchSnapshot, LaunchAction } from '@/domain/launch'
import type { Mode } from '@/domain/studio'

type Team = LaunchSnapshot['teams'][number]
const url = (mode: Mode, id?: string) =>
  '/launch?mode=' + mode + (id ? '&org=' + encodeURIComponent(id) : '')
const when = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Dial({ team }: { team: Team }) {
  const total = team.tests.length
  return (
    <div className="launch-dial" aria-label={team.passed + ' of ' + total + ' checks passed'}>
      <svg aria-hidden viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="53" fill="none" stroke="#ffffff18" strokeWidth="5" />
        <circle
          cx="60"
          cy="60"
          r="53"
          strokeWidth="5"
          fill="none"
          pathLength="100"
          stroke="currentColor"
          strokeLinecap="round"
          strokeDasharray={(100 * team.passed) / total + ' 100'}
        />
      </svg>
      <b>
        {team.passed}
        <span> / {total}</span>
      </b>
      <span>checks passed</span>
    </div>
  )
}

export default function LaunchDesk() {
  const [mode, setMode] = useState<Mode>('personal'),
    [state, set] = useState<LaunchSnapshot>(),
    [org, choose] = useState('')
  const [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [notice, say] = useState('')
  const working = useRef(false)
  const load = useCallback(async (m: Mode, id?: string, cmd?: LaunchAction, version?: number) => {
    if (working.current) return
    working.current = true
    wait(true)
    warn('')
    if (cmd?.type !== 'tick') say('')
    try {
      const input = { mode: m, cmd, version }
      let res = await fetch('/api/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'launch' },
        body: JSON.stringify(input),
      })
      if (res.status === 401 && m === 'sample' && process.env.NODE_ENV === 'development')
        res = await (await import('./preview')).preview(input)
      const data = (await res.json()) as LaunchSnapshot & { message?: string }
      if (!res.ok) {
        if (!cmd || [401, 403, 409].includes(res.status)) set(undefined)
        warn(data.message ?? 'Could not verify the records. Refresh to try again.')
        return
      }
      const focus =
        cmd?.type === 'drill'
          ? 'pilot-drill'
          : (data.teams.find((x) => x.id === id)?.id ??
            data.teams.find((x) => x.id === 'pilot-drill')?.id ??
            data.teams[0]?.id ??
            '')
      if (cmd?.type === 'drill') history.replaceState(null, '', url(m, focus))
      set(data)
      choose(focus)
      if (cmd?.type === 'drill' || cmd?.type === 'interrupt')
        say('A simulated transfer check failed. Run reconciliation to check it again.')
      if (cmd?.type === 'automatic')
        say(
          cmd.enabled
            ? 'Automatic checks enabled for this organization.'
            : 'Automatic checks stopped for this organization.',
        )
      if (cmd?.type === 'connection') {
        if (data.teams.find((x) => x.id === focus)?.probe === data.at)
          say(m === 'sample' ? 'Sample connection checked.' : 'Stripe sandbox connection verified.')
        else warn('Could not verify the test connection. Review the sandbox settings.')
      }
      if (data.batch) {
        const b = data.batch
        say(
          (cmd?.type === 'tick' ? 'Automatic check' : 'Reconciliation') +
            ' · ' +
            b.processed +
            ' checked · ' +
            b.failed +
            ' failed across ' +
            b.teams +
            (b.teams === 1 ? ' organization.' : ' organizations.'),
        )
      }
    } catch {
      set(undefined)
      warn('Could not confirm the result. Refresh before trying again.')
    } finally {
      working.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      const p = new URLSearchParams(location.search)
      const m = p.get('mode') === 'sample' ? 'sample' : 'personal'
      setMode(m)
      void load(m, p.get('org') ?? undefined)
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      cancelled = true
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const demo = mode === 'sample',
    enabled = demo || !!state?.settings.configured
  const team = state?.teams.find((x) => x.id === org)
  const send = (cmd: LaunchAction) => void load(mode, org, cmd, state?.version)
  useEffect(() => {
    if (!state || !enabled || busy || error || !state.teams.some((t) => t.automatic)) return
    const tick = () => {
      if (document.visibilityState === 'hidden' || working.current) return
      void load(mode, org, { type: 'tick' }, state.version)
    }
    const timer = window.setTimeout(tick, state.due ? 1500 : 15 * 60000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [state, enabled, busy, error, load, mode, org])
  const focus = (id: string) => {
    choose(id)
    history.replaceState(null, '', url(mode, id))
    say('')
    warn('')
  }
  const base = '?mode=' + mode + '&org=' + encodeURIComponent(org)
  const drill = demo && team?.id === 'pilot-drill'
  const ready = team?.passed === team?.tests.length
  const first = team?.tests.find((x) => !x.ok)
  const review = team?.audit
  return (
    <div className="partner launch">
      <header>
        <div className="wrap top">
          <a className="brand" href={'/?mode=' + mode}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={'/?mode=' + mode}>
              Studio
            </a>
            <a className="btn ghost" href={url(demo ? 'personal' : 'sample')}>
              {demo ? 'Personal' : 'Try sample'}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line p-head">
          <div>
            <div className="eyebrow">{demo ? 'Fictional pilot' : 'Private pilot'} · Owner</div>
            <h1>
              Launch <em>desk</em>
            </h1>
          </div>
          <div className="actions">
            {state && team && (
              <label className="launch-choice">
                <select
                  aria-label="Pilot team"
                  value={org}
                  onChange={(e) => focus(e.target.value)}
                  disabled={busy}
                >
                  {state.teams.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.name} · {x.passed}/{x.tests.length}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden />
              </label>
            )}
            <button className="link" disabled={busy} onClick={() => void load(mode, org)}>
              <RefreshCw size={17} /> Refresh
            </button>
          </div>
        </div>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {busy && !state && <p>Checking your pilot…</p>}
        {state && (
          <fieldset disabled={busy} className="stack">
            {demo && !state.teams.some((t) => t.id === 'pilot-drill') && (
              <section className="launch-invite line">
                <div>
                  <div className="eyebrow">Sample exercise</div>
                  <h2>Catch a payment issue</h2>
                  <p>
                    Trace a $25 test royalty from a licensed case to a failed transfer check at
                    Cedar Supply. No money moves.
                  </p>
                </div>
                <button className="btn" onClick={() => send({ type: 'drill', confirm: true })}>
                  <Play size={16} />
                  Start pilot drill
                </button>
              </section>
            )}
            {notice && (
              <div className="launch-note" role="status">
                {notice}
              </div>
            )}
            {!team && !demo && (
              <section className="launch-invite stack">
                <h2>Set up your first pilot</h2>
                <p>
                  Start with a private organization, then add a reviewer and a reader. No
                  invitations are sent.
                </p>
                <div className="actions">
                  <a href="/partners?mode=personal" className="btn">
                    Create organization
                  </a>
                  <a className="link" href={url('sample')}>
                    Try the fictional exercise
                  </a>
                </div>
              </section>
            )}
            {team && (
              <>
                <section className="launch-hero">
                  <Dial team={team} />
                  <div>
                    <div className="eyebrow">{team.name}</div>
                    <h2>
                      {ready
                        ? demo
                          ? 'Sample checks passed'
                          : 'Pilot checks passed'
                        : team.failed
                          ? 'Transfer needs review'
                          : first?.name + ' needs attention'}
                    </h2>
                    <p>
                      {ready
                        ? 'These checks cover the test workflow. Real billing and public access remain disabled.'
                        : team.failed
                          ? 'Further distributions are paused. Run reconciliation to verify the existing transfer without sending it twice.'
                          : first?.detail}
                    </p>
                  </div>
                  <dl>
                    {[
                      ['Test credits', String(team.credits)],
                      ['On hold', currency(team.held)],
                      ['Under review', currency(team.recovery)],
                    ].map(([label, value]) => (
                      <div className="line" key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <div className="launch-grid">
                  <section className="panel launch-checks">
                    <h2>
                      <ListChecks />
                      Pilot checklist
                    </h2>
                    <ul>
                      {team.tests.map((x) => (
                        <li key={x.name}>
                          {x.ok ? (
                            <CircleCheck className="pass" aria-label="Passed" />
                          ) : (
                            <CircleDashed className="gold" aria-label="Needs attention" />
                          )}
                          <div>
                            <b>{x.name}</b>
                            <span>{x.detail}</span>
                          </div>
                          <a
                            className="link"
                            href={'/' + x.desk + base}
                            aria-label={'Open ' + x.name}
                          >
                            {x.desk === 'access'
                              ? 'Access'
                              : x.desk === 'partners'
                                ? 'Team'
                                : 'Revenue'}
                          </a>
                        </li>
                      ))}
                    </ul>
                    <a className="link" href={'/access' + base}>
                      <Users size={17} />
                      Manage registration links
                    </a>
                  </section>
                  <aside className="stack">
                    <section className="panel stack">
                      <h2>
                        <Activity />
                        Reconciliation
                      </h2>
                      <p>
                        {team.paymentCount} {team.paymentCount === 1 ? 'invoice' : 'invoices'} ·{' '}
                        {team.transferCount}{' '}
                        {team.transferCount === 1 ? 'distribution' : 'distributions'}
                      </p>
                      {!!team.issues.length && (
                        <div className="launch-issues">
                          {team.issues.map((x) => (
                            <span key={x}>
                              <CircleAlert size={16} />
                              {x}
                            </span>
                          ))}
                        </div>
                      )}
                      {review && (
                        <div className="launch-history">
                          <b>Last {review.trigger} check</b>
                          <span>{when(review.at)}</span>
                          <span>
                            {review.invoices + review.transfers} checked · {review.failed} failed
                          </span>
                        </div>
                      )}
                      {!!team.count && enabled && (
                        <button
                          className="btn"
                          onClick={() => send({ type: 'verify', org, confirm: true })}
                        >
                          Run reconciliation
                        </button>
                      )}
                      {drill && !team.failed && (
                        <button
                          className="link"
                          onClick={() => send({ type: 'interrupt', org, confirm: true })}
                        >
                          Simulate a failed check
                        </button>
                      )}
                      <span>
                        {demo ? 'Uses fictional records.' : 'Reads Stripe test records.'} Each run
                        checks up to three of this team’s oldest records. It never creates a
                        transfer.
                      </span>
                      {(enabled || team.automatic) && (
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={team.automatic}
                            onChange={(e) =>
                              send({
                                type: 'automatic',
                                org,
                                enabled: e.target.checked,
                                confirm: true,
                              })
                            }
                          />
                          Automatic checks for this team
                        </label>
                      )}
                      <small>
                        {enabled
                          ? state.due +
                            ' due across opted-in teams. Keep this desk open for automatic checks every 15 minutes.'
                          : 'Automatic checks need a test connection.'}
                      </small>
                      {!demo && (
                        <small>
                          {team.scheduledAt
                            ? 'Last background run · ' + when(team.scheduledAt)
                            : state.settings.scheduled
                              ? 'Background checks permitted. No completed background run recorded.'
                              : 'Background checks are disabled.'}
                        </small>
                      )}
                    </section>
                    <section className="panel stack">
                      <h2>
                        <ShieldCheck />
                        Test connection
                      </h2>
                      <p>
                        {demo
                          ? 'Sample mode uses fictional accounts.'
                          : enabled
                            ? 'Check Stripe test access without initiating a payment.'
                            : 'Stripe is disconnected. Configure the test key, owner ID and billing origin on the server.'}
                      </p>
                      {team.probe && <small>Last successful check · {when(team.probe)}</small>}
                      {enabled && !team.paused && (
                        <button
                          className="btn ghost"
                          onClick={() => send({ type: 'connection', org, confirm: true })}
                        >
                          {demo ? 'Check sample connection' : 'Verify Stripe sandbox'}
                        </button>
                      )}
                      <a className="link" href={'/revenue' + base}>
                        Open revenue desk
                      </a>
                    </section>
                  </aside>
                </div>
              </>
            )}
            <p className="launch-foot">
              Owner-only pilot · {demo ? 'Simulated activity' : 'Test mode only'} · No live charges
              or bank payouts
            </p>
          </fieldset>
        )}
      </main>
    </div>
  )
}
