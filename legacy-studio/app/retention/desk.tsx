'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CalendarClock,
  Download,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Search,
  Clock3,
} from 'lucide-react'
import type { Mode } from '@/domain/studio'
import type { Customer, RetentionAction, RetentionSnapshot } from '@/domain/retention'
import { date } from '../shared'
import { FollowUps } from './follow-ups'
import { Outcomes, Terms, exportSummary } from './outcomes'

const filters = ['Customers', 'Due or waiting', 'Ending in 7 days', 'Repeat customers'] as const
type Filter = (typeof filters)[number]
const tabs = ['Follow-ups', 'Outcomes', 'Term history'] as const
const messages: Record<RetentionAction['type'], string> = {
  demo: 'Bayline Packaging added to Sample. The payment and review request are fictional.',
  plan: 'Reader request scheduled. No message was sent.',
  add: 'Follow-up saved. No message was sent.',
  edit: 'Follow-up updated.',
  close: 'Outcome saved. No subscription changed.',
  reopen: 'Follow-up reopened.',
}
const url = (m: Mode, id?: string) =>
  '/retention?mode=' + m + (id ? '&org=' + encodeURIComponent(id) : '')
function matches(t: Customer, filter: Filter) {
  switch (filter) {
    case 'Due or waiting':
      return t.due > 0
    case 'Ending in 7 days':
      return t.ending
    case 'Repeat customers':
      return t.history.length >= 2
    default:
      return true
  }
}
function Overview({ team: t, mode }: { team: Customer; mode: Mode }) {
  const base = '?mode=' + mode + '&org=' + encodeURIComponent(t.id)
  const targets = {
    revenue: ['/revenue' + base, 'Open billing'],
    activate: ['/activate' + base, 'First match guide'],
    partners: ['/partners' + base, 'Manage team'],
    reports: ['/partners' + base + '&tab=reports', 'Open pilot reports'],
    launch: ['/launch' + base, 'Launch checks'],
  }
  const [href, title] = targets[t.action.desk]
  const b = t.term
  return (
    <>
      <div className="rt-profile">
        <div className="line">
          <div className="eyebrow">
            {b ? b.plan + ' · ' + b.number : 'Customer'}
            {t.scope ? ' · ' + t.scope : ''}
          </div>
          <span className="rt-status" data-state={t.action.status}>
            {t.action.status}
          </span>
        </div>
        <h2>{t.name}</h2>
        <div className="rt-strip">
          <div>
            <small>Package usage</small>
            <b>{b ? t.evidence.total + ' of ' + b.uses : 'No invoice'}</b>
            {b && <progress value={t.evidence.total} max={b.uses} aria-label="Matches used" />}
          </div>
          <div>
            <small>Confirmed</small>
            <b>
              {t.evidence.graded ? t.evidence.confirmed + ' of ' + t.evidence.graded : 'No grades'}
            </b>
            <small>
              {t.evidence.ungraded ? t.evidence.ungraded + ' ungraded' : 'Reviewed matches'}
            </small>
          </div>
          <div>
            <small>Term end · UTC</small>
            <b>{b?.until ? date(b.until) : 'Pending'}</b>
            <small>
              {b?.state ?? 'No plan'}
              {b?.stale ? ' · Check due' : b?.days ? ' · ' + b.days + 'd left' : ''}
            </small>
          </div>
        </div>
        <div className="line rt-sub">
          <small>Last match · {t.last ? date(t.last) + ' UTC' : 'None this term'}</small>
          <small>
            {b?.recurring
              ? b.stop
                ? 'Renewal stopped'
                : b.paid
                  ? 'Team · Check renewal in Revenue'
                  : 'Team · Payment pending'
              : b
                ? 'Pilot · Ends automatically'
                : 'No plan'}
          </small>
        </div>
      </div>
      <section className="rt-advice">
        <div>
          <b>{t.action.title}</b>
          <p>{t.action.detail}</p>
          {t.intent && <small>Last recorded intention · {t.intent}</small>}
        </div>
        <a href={href} className="link">
          {title}
        </a>
      </section>
    </>
  )
}
function Workspace({
  state,
  team,
  save,
}: {
  state: RetentionSnapshot
  team: Customer
  save: (cmd: RetentionAction) => void
}) {
  const [tab, select] = useState<(typeof tabs)[number]>('Follow-ups')
  const base = '?mode=' + state.mode + '&org=' + encodeURIComponent(team.id)
  return (
    <div className="rt-detail panel">
      <Overview team={team} mode={state.mode} />
      {(team.renewal ||
        (team.term?.plan === 'Pilot' &&
          (team.intent === 'Interested in another term' ||
            team.ending ||
            team.action.status === 'Ended' ||
            team.action.status === 'Renewal'))) && (
        <div className="actions rt-renew">
          <a className="btn ghost" href={'/renewals' + base}>
            {team.renewal ? 'Review renewal' : 'Review next term'}
          </a>
          <small>Customer approval is required before checkout.</small>
        </div>
      )}
      <div className="p-tabs" role="group" aria-label="Customer sections">
        {tabs.map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => select(x)}>
            {x}
            {x === 'Follow-ups' && team.open > 0 && <span> {team.open}</span>}
          </button>
        ))}
      </div>
      {tab === 'Follow-ups' ? (
        <FollowUps team={team} state={state} save={save} />
      ) : tab === 'Outcomes' ? (
        <Outcomes team={team} />
      ) : (
        <Terms team={team} />
      )}
      <div className="actions rt-links">
        <a className="link" href={'/revenue' + base}>
          Revenue desk
        </a>
        <a className="link" href={'/partners' + base}>
          Organization desk
        </a>
        {team.guide && (
          <a className="link" href={'/activate' + base}>
            First match
          </a>
        )}
      </div>
    </div>
  )
}

export default function RetentionDesk() {
  const [mode, route] = useState<Mode>('personal')
  const [state, set] = useState<RetentionSnapshot>()
  const [id, choose] = useState('')
  const [filter, select] = useState<Filter>('Customers')
  const [query, search] = useState('')
  const [busy, wait] = useState(true)
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const working = useRef(false)
  const alert = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (error) alert.current?.focus()
  }, [error])
  const load = useCallback(
    async (m: Mode, focus: string, cmd?: RetentionAction, version?: number) => {
      if (working.current) return
      working.current = true
      wait(true)
      warn('')
      say('')
      route(m)
      try {
        const input = { mode: m, cmd, version }
        let res = await fetch('/api/retention', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'retention' },
          body: JSON.stringify(input),
        })
        if (res.status === 401 && m === 'sample' && process.env.NODE_ENV === 'development')
          res = (await import('./preview')).preview(input)
        const data = (await res.json()) as RetentionSnapshot & { message?: string }
        if (!res.ok) {
          if (
            !cmd ||
            res.status !== 400 ||
            /unavailable|no longer available/i.test(data.message ?? '')
          )
            set(undefined)
          warn(data.message ?? 'Refresh to verify the saved status.')
          return
        }
        const target = cmd?.type === 'demo' ? 'retention-sample' : focus
        const current = data.teams.find((t) => t.id === target)?.id ?? data.teams[0]?.id ?? ''
        if (target && target !== current) warn('That customer is unavailable in this workspace.')
        set(data)
        choose(current)
        select('Customers')
        search('')
        history.replaceState(null, '', url(m, current))
        if (cmd) say(messages[cmd.type])
      } catch {
        set(undefined)
        warn('Could not confirm the latest activity. Reload to check your records.')
      } finally {
        working.current = false
        wait(false)
      }
    },
    [],
  )
  useEffect(() => {
    let stopped = false
    const p = new URLSearchParams(location.search)
    queueMicrotask(() => {
      if (!stopped)
        void load(p.get('mode') === 'sample' ? 'sample' : 'personal', p.get('org') ?? '')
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
  const change = (target: string) => {
    choose(target)
    say('')
    warn('')
    history.replaceState(null, '', url(mode, target))
  }
  const visible =
    state?.teams.filter(
      (t) => matches(t, filter) && t.name.toLowerCase().includes(query.trim().toLowerCase()),
    ) ?? []
  const team = visible.find((t) => t.id === id) ?? visible[0]
  const save = (cmd: RetentionAction) => void load(mode, team?.id ?? '', cmd, state?.version)
  const reload = () => void load(mode, team?.id ?? id)
  const totals = state
    ? [state.stats.customers, state.stats.due, state.stats.ending, state.stats.repeat]
    : []
  const tryDemo = (
    <button className="btn" onClick={() => save({ type: 'demo', confirm: true })}>
      Start retention sample
    </button>
  )
  return (
    <div className="partner rt">
      <header>
        <div className="wrap top">
          <a className="brand" href={'/?mode=' + mode}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={'/plans?mode=' + mode + '&desk=owner'}>
              Sales desk
            </a>
            <a className="link" href={'/revenue?mode=' + mode}>
              Revenue
            </a>
            <a className="btn ghost" href={url(demo ? 'personal' : 'sample')}>
              {demo ? 'Personal' : 'Try sample'}
            </a>
            <button
              className="link"
              aria-label="Refresh retention"
              onClick={reload}
              disabled={busy}
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line rt-heading">
          <div>
            <div className="eyebrow">
              {demo ? 'Fictional customers' : 'Owner workspace'} · Test mode
            </div>
            <h1>
              Customer <em>retention</em>
            </h1>
          </div>
          {state && state.teams.length > 0 && (
            <button className="link" disabled={busy} onClick={() => exportSummary(state)}>
              <Download />
              Export all customers
            </button>
          )}
        </div>
        {error && (
          <div role="alert" ref={alert} tabIndex={-1} className="error">
            {error}{' '}
            <button disabled={busy} className="link" onClick={reload}>
              Reload retention
            </button>
          </div>
        )}
        <div role="status" className="rt-notice">
          {busy ? 'Checking customer activity…' : notice}
        </div>
        {state && (
          <fieldset className="stack" disabled={busy}>
            {!state.teams.length ? (
              <section className="rt-empty">
                <div>
                  <div className="eyebrow">
                    {demo ? 'Bayline Packaging · Pilot' : 'Customer follow-ups'}
                  </div>
                  <h2>
                    {demo ? 'Five days left in the pilot.' : 'Bring your first customer here.'}
                  </h2>
                  <p>
                    {demo
                      ? 'Three tickets reviewed. Two useful clues. One reader wants another review. Decide what to follow up on before the term ends.'
                      : 'Create a customer and test invoice in Revenue, or approve a request in Sales. A reader’s request for another review will also bring their team here.'}
                  </p>
                  {state.canDemo ? (
                    tryDemo
                  ) : (
                    <a className="btn" href={'/revenue?mode=' + mode + '&setup=1'}>
                      Open customer setup
                    </a>
                  )}
                  <small>
                    {demo
                      ? state.canDemo
                        ? 'Adds one fictional team, a $500 test payment and a reader request to Sample.'
                        : 'The original sample case or customer slot is unavailable. Use customer setup to continue.'
                      : 'You can also explore the fictional sample without changing personal records.'}
                  </small>
                </div>
                <div className="rt-preview">
                  <CalendarClock />
                  <h3>Review the next step</h3>
                  <p>
                    Check remaining matches and review outcomes. Schedule a private check-in or
                    record a decision.
                  </p>
                  <small>
                    Nothing here sends email, collects payment or changes renewal settings.
                  </small>
                </div>
              </section>
            ) : (
              <>
                <div className="rt-metrics" role="group" aria-label="Filter customers">
                  {filters.map((f, i) => (
                    <button
                      key={f}
                      aria-pressed={filter === f}
                      onClick={() => {
                        select(f)
                        search('')
                        say('')
                        const first = state.teams.find((t) => matches(t, f))
                        change(first?.id ?? '')
                      }}
                    >
                      <span>{f}</span>
                      <strong>{totals[i]}</strong>
                      <small>
                        {
                          [
                            'With billing or follow-ups',
                            'Tasks and new requests',
                            'Paid terms',
                            'Two or more paid terms',
                          ][i]
                        }
                      </small>
                    </button>
                  ))}
                </div>
                <div className="rt-layout">
                  <aside className="stack">
                    <div className="panel rt-list">
                      <label className="rt-search">
                        <Search size={17} />
                        <input
                          type="search"
                          placeholder="Find a customer"
                          aria-label="Find a customer"
                          value={query}
                          onChange={(e) => search(e.target.value)}
                        />
                      </label>
                      {visible.map((t) => (
                        <button
                          className="rt-row"
                          aria-pressed={team?.id === t.id}
                          key={t.id}
                          onClick={() => change(t.id)}
                        >
                          <b>{t.name}</b>
                          <span className="line">
                            <small>{t.action.status}</small>
                            {t.due ? (
                              <span className="rt-wait">
                                <Clock3 />
                                {t.due} waiting
                              </span>
                            ) : t.nextDue ? (
                              <small>Due {t.nextDue}</small>
                            ) : t.ending ? (
                              <small>Ending soon</small>
                            ) : null}
                          </span>
                        </button>
                      ))}
                      {!visible.length && (
                        <div className="rt-quiet">
                          <p>No matching customers.</p>
                          <button
                            className="link"
                            onClick={() => {
                              select('Customers')
                              search('')
                              change(state.teams[0].id)
                            }}
                          >
                            Show all customers
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="rt-aside stack">
                      <small>
                        <CheckCircle2 /> {state.stats.confirmed} of {state.stats.customers}{' '}
                        customers have a confirmed match on their latest invoice with payment and no
                        hold.
                      </small>
                      <small>
                        <ShieldCheck /> Private owner view · {state.today} UTC. No automatic contact
                        or billing.
                      </small>
                      {state.canDemo && (
                        <>
                          <small>
                            Try a fictional paid pilot with three reviews and a follow-up request.
                          </small>
                          {tryDemo}
                        </>
                      )}
                    </div>
                  </aside>
                  {team && (
                    <Workspace
                      key={team.id + '-' + state.version}
                      team={team}
                      state={state}
                      save={save}
                    />
                  )}
                </div>
                <details className="rt-help">
                  <summary>How the desk prioritizes customers</summary>
                  <p>
                    Billing holds and pauses come first, then overdue tasks, reader requests and
                    terms ending within seven days. A week without a new match prompts a usage
                    check. One remaining match prompts a capacity review. Each suggestion uses
                    recorded activity.
                  </p>
                  <p>
                    Due or waiting counts unscheduled requests, unavailable linked tasks and tasks
                    due by today. The export includes every listed account by invoice reference and
                    excludes names, emails and private notes.
                  </p>
                </details>
              </>
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
