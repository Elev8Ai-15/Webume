'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Building2, RefreshCw, UsersRound, Plus, ShieldCheck, PlayCircle } from 'lucide-react'
import type { Action } from '@/domain/partners'
import type { Snapshot } from '@/domain/partner-store'
import { readDesk, type Options } from './client'
import { Reports, ReaderReport } from './report'
import { date } from '../shared'
import { Form, Members, Licenses, Reviews, Tickets, History, type View } from './forms'
const notes: Record<Action['type'], string> = {
  publishListing: 'Listing added.',
  hideListing: 'Listing removed.',
  order: 'Request saved.',
  cancelOrder: 'Request cancelled.',
  resolveOrder: 'Request reviewed.',
  create: 'Organization created.',
  invite: 'Invitation saved. No email was sent.',
  join: 'Membership accepted.',
  qualify: 'Qualification recorded for 90 days.',
  remove: 'Access removed.',
  request: 'Review assigned.',
  decide: 'Decision saved.',
  issue: 'License activated.',
  test: 'Baseline locked.',
  answer: 'Answer locked for grading.',
  grade: 'Outcome recorded.',
  revoke: 'Access revoked.',
  pause: 'Access settings updated.',
  shareReport: 'Pilot report shared privately. No email was sent.',
  withdrawReport: 'Report withdrawn. Saved files cannot be recalled.',
  receiveReport: 'Report acknowledged.',
}
function suggest(v: View) {
  if (v.paused)
    return { text: 'The organization is paused. The owner can restore access.', role: 'owner' }
  if (v.pending) return { text: 'Accept this invitation to continue.' }
  if (v.role === 'reviewer') {
    if (v.grants.some((g) => g.facts))
      return { text: 'Read the case and record a decision as the reviewer.' }
    if (v.runs.length)
      return { text: 'Compare the locked answers with the closed record, then record the outcome.' }
    return {
      text: 'Return to the owner to manage the license or see ticket results.',
      role: 'owner',
    }
  }
  if (v.role === 'reader') {
    if (v.report)
      return {
        text: 'Open your pilot report to review the results and acknowledge receipt.',
        role: 'owner',
      }
    if (v.runs.some((r) => r.hint))
      return { text: 'Use the clue to make your second assessment, then lock your answer.' }
    if (v.runs.some((r) => r.status === 'Awaiting grade'))
      return {
        text: 'Your answer is locked. Switch to the reviewer to grade it.',
        role: 'reviewer',
      }
    return { text: 'Test a fictional past ticket. The sample fields are filled in for you.' }
  }
  if (v.runs.some((r) => r.status === 'Awaiting grade'))
    return { text: 'The reader has submitted an answer. Grade it independently.', role: 'reviewer' }
  if (v.grants.some((g) => g.status === 'Awaiting review'))
    return { text: 'Your case is ready for an independent decision.', role: 'reviewer' }
  if (v.grants.some((g) => g.status === 'Ready to license'))
    return {
      text: 'The evidence was approved. Choose a duration and use limit to activate a license.',
    }
  const recipient = v.recipients?.find((x) => x.report && !x.expired)
  if (recipient)
    return recipient.report?.receipt
      ? { text: 'Your reader acknowledged the report. Open Pilot reports to check their response.' }
      : {
          text: 'Your pilot report is ready. Switch to the selected reader to view it.',
          role: 'reader',
          recipient: recipient.id,
        }
  if (v.runs.some((r) => r.status === 'Confirmed'))
    return {
      text: 'A confirmed comparison added $25 in simulated credit. Compare both answers in Tickets or prepare a private summary in Pilot reports.',
    }
  if (
    v.grants.some((g) => g.status === 'Active') ||
    v.runs.some((r) => r.status === 'Answer needed')
  )
    return { text: 'Try a historical comparison with the reader account.', role: 'reader' }
  return {
    text: 'Start by requesting a review of the carton seal case. Switch roles here at each step.',
  }
}
function Counts({ v }: { v: View }) {
  return (
    <div className="p-metrics">
      {[
        [v.members.filter((m) => m.status === 'Joined').length, 'Members'],
        [v.grants.filter((g) => g.status === 'Active').length, 'Active licenses'],
        [v.runs.length, 'Tickets'],
        ['$' + 25 * v.runs.filter((r) => r.status === 'Confirmed').length, 'Simulated credits'],
      ].map(([n, title]) => (
        <div key={title}>
          <strong>{n}</strong>
          <small>{title}</small>
        </div>
      ))}
    </div>
  )
}
export default function Hub() {
  const [snapshot, set] = useState<Snapshot>(),
    [options, choose] = useState<Options>({ mode: 'personal' }),
    [busy, wait] = useState(true)
  const [error, warn] = useState(''),
    [success, notify] = useState(''),
    [tab, select] = useState('Licenses'),
    [creating, create] = useState(false)
  const [recipient, pickRecipient] = useState('')
  const [pendingId, pending] = useState<string>()
  const [preferred, prefer] = useState(''),
    seq = useRef(0)
  const refresh = useCallback(async (opts: Options, cmd?: Action, version?: number) => {
    const n = ++seq.current
    wait(true)
    pending(opts.orgId)
    warn('')
    notify('')
    try {
      const { res, data } = await readDesk(opts, cmd, version)
      if (n !== seq.current) return
      if (!res.ok) {
        if (
          !cmd ||
          [401, 403, 409].includes(res.status) ||
          /unavailable|access ended|not active/i.test(data.message)
        )
          set(undefined)
        warn(data.message || 'Refresh to check the latest records.')
        return
      }
      set(data)
      choose({ ...opts, orgId: data.view?.id })
      if (cmd) {
        notify(notes[cmd.type])
        if (
          opts.mode === 'sample' ||
          ['test', 'grade', 'request', 'decide', 'issue'].includes(cmd.type)
        )
          window.scrollTo(0, 0)
      }
      if (!cmd || cmd.type === 'create') {
        const viewTab = !cmd && new URL(location.href).searchParams.get('tab')
        select(
          viewTab === 'reports'
            ? 'Pilot reports'
            : viewTab === 'members' || (cmd?.type === 'create' && opts.mode === 'personal')
              ? 'Members'
              : 'Licenses',
        )
        pickRecipient('')
        create(false)
      }
    } catch {
      if (n === seq.current) warn('Unable to confirm your latest records. Reconnect and refresh.')
    } finally {
      if (n === seq.current) wait(false)
    }
  }, [])
  useEffect(() => {
    const url = new URL(location.href)
    const mode = url.searchParams.get('mode') === 'sample' ? 'sample' : 'personal'
    let disposed = false
    queueMicrotask(() => {
      if (disposed) return
      prefer(url.searchParams.get('case') || (mode === 'sample' ? 'c0' : ''))
      choose({ mode })
      const as = mode === 'sample' ? url.searchParams.get('as') || undefined : undefined
      void refresh({ mode, orgId: url.searchParams.get('org') || undefined, as })
    })
    const sync = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', sync)
    return () => {
      disposed = true
      window.removeEventListener('pageshow', sync)
    }
  }, [refresh])
  useEffect(() => {
    if (!success) return
    const timeout = window.setTimeout(() => notify(''), 3700)
    return () => window.clearTimeout(timeout)
  }, [success])
  const mode = options.mode,
    demo = mode === 'sample',
    v = snapshot?.view,
    owner = v?.role === 'owner'
  const save = (a: Action) => {
    if (busy) return
    if (a.type === 'create') void refresh({ mode }, a, snapshot?.ownerVersion)
    else void refresh(options, a, snapshot?.version)
  }
  const go = (as?: string) => void refresh({ mode, orgId: v?.id, as: as || undefined })
  const home = '/?mode=' + mode
  const tip = demo && v ? suggest(v) : undefined
  const next =
    tip?.role === 'owner'
      ? ''
      : (tip?.recipient ?? snapshot?.actors.find((m) => m.role === tip?.role)?.id)
  return (
    <div className="partner">
      <header>
        <div className="wrap top">
          <a href={home} className="brand">
            <span className="p-logo" aria-hidden="true" />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={home}>
              Studio
            </a>
            <a className="btn ghost" href={'/partners?mode=' + (demo ? 'personal' : 'sample')}>
              {demo ? 'Personal' : 'Try sample'}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line p-head">
          <div>
            <div className="eyebrow">{demo ? 'Sample workspace' : 'Private workspace'}</div>
            <h1>
              Organization <em>desk</em>
            </h1>
          </div>
          <div className="actions">
            {snapshot && snapshot.list.length > 0 && (
              <label>
                <select
                  aria-label="Organization"
                  value={(busy && pendingId) || v?.id || ''}
                  disabled={busy}
                  onChange={(e) => void refresh({ mode, orgId: e.target.value })}
                >
                  {snapshot.list.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.pending ? ' · Invitation' : demo ? '' : ' · ' + item.role}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {v && (!demo || owner) && (
              <button className="btn ghost" disabled={busy} onClick={() => create(!creating)}>
                {creating ? (
                  'Cancel'
                ) : (
                  <>
                    <Plus />
                    New organization
                  </>
                )}
              </button>
            )}
            <button
              className="link"
              aria-label="Refresh organizations"
              title="Refresh"
              disabled={busy}
              onClick={() => void refresh(snapshot ? options : { mode })}
            >
              <RefreshCw />
            </button>
          </div>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}{' '}
            <button className="link" disabled={busy} onClick={() => void refresh({ mode })}>
              Reload organizations
            </button>
          </div>
        )}
        {busy && !snapshot && <p role="status">Loading your organizations…</p>}
        <fieldset
          className="stack"
          disabled={busy}
          key={(v?.id ?? '') + '-' + (snapshot?.version ?? 0) + '-' + options.as}
        >
          {snapshot && (!v || creating) && (
            <div className="panel pad p-columns p-welcome">
              <section className="stack">
                <Building2 size={35} className="gold" />
                <h2>Create an organization</h2>
                <Form
                  submit={(f) => save({ type: 'create', name: f('name') })}
                  label="Create organization"
                >
                  <label>
                    Organization name
                    <input
                      required
                      name="name"
                      maxLength={90}
                      minLength={2}
                      placeholder="Company or team"
                    />
                  </label>
                </Form>
              </section>
              <aside className="stack">
                <h3>Share one lesson at a time.</h3>
                <p>
                  Invite a reviewer to check a redacted case. Set a time limit and a use limit. See
                  whether the clue changes a reader’s answer to a past ticket.
                </p>
                <small>
                  Invitations require existing site access. Use fictional or authorized redacted
                  records only. All credits are simulated.
                </small>
                {!demo && (
                  <a className="link" href="/partners?mode=sample">
                    <PlayCircle />
                    Try the fictional pilot
                  </a>
                )}
              </aside>
            </div>
          )}
          {v && !creating && (
            <>
              {demo && tip && (
                <div className="p-tour">
                  <div>
                    <b className="gold">Fictional pilot</b>
                    <p>{tip.text}</p>
                  </div>
                  <div className="actions">
                    {tip.role && next !== undefined && v.role !== tip.role && (
                      <button className="btn" onClick={() => go(next)}>
                        Switch to {tip.role}
                      </button>
                    )}
                    <label>
                      <select
                        aria-label="Sample role"
                        value={options.as ?? ''}
                        onChange={(e) => go(e.target.value)}
                      >
                        <option value="">Owner</option>
                        {snapshot.actors.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.role === 'reader' ? 'Reader' : 'Reviewer'} · {a.email.split('@')[0]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}
              <div className="p-title line">
                <div>
                  <small className="p-role">
                    {v.role} {v.paused ? '· paused' : ''}
                  </small>
                  <h2>{v.name}</h2>
                </div>
                {owner && <Counts v={v} />}
              </div>
              {v.beta && (
                <a
                  className="link"
                  href={
                    '/beta?mode=' +
                    mode +
                    '&org=' +
                    encodeURIComponent(v.id) +
                    (options.as ? '&as=' + encodeURIComponent(options.as) : '')
                  }
                >
                  Private beta · {v.beta.allowed ? 'Matching open' : 'Review access'}
                </a>
              )}
              {v.guide && (
                <a
                  className="link"
                  href={
                    '/activate?mode=' +
                    mode +
                    '&org=' +
                    v.id +
                    (options.as ? '&as=' + encodeURIComponent(options.as) : '')
                  }
                >
                  First match guide
                </a>
              )}
              {!v.pending && (
                <div className="actions">
                  <a
                    className="link"
                    href={
                      '/marketplace?mode=' +
                      mode +
                      '&org=' +
                      v.id +
                      (demo ? '&as=' + (options.as || 'owner') : '')
                    }
                  >
                    {owner ? 'Manage marketplace' : 'Marketplace'}
                  </a>
                  {owner && v.market.orders.some((x) => x.status === 'Requested') && (
                    <span className="p-state p-pending">Access requests pending</span>
                  )}
                </div>
              )}
              {(owner || v.usage) && (
                <div className="line">
                  {v.usage && (
                    <small>
                      {v.usage.state} · {v.usage.remaining} of {v.usage.uses} package uses left{' '}
                      {v.usage.until && ' · through ' + date(v.usage.until)}
                    </small>
                  )}
                  {v.renewal && (
                    <a
                      className="link"
                      href={
                        '/renewals?mode=' +
                        mode +
                        '&org=' +
                        encodeURIComponent(v.id) +
                        (demo && !owner ? '&as=buyer' : '')
                      }
                    >
                      Review renewal
                    </a>
                  )}
                  {owner && (v.id !== 'market-sample' || v.usage || v.market.orders.length > 0) && (
                    <a className="link" href={'/revenue?mode=' + mode + '&org=' + v.id}>
                      Revenue & billing
                    </a>
                  )}
                </div>
              )}
              {v.paused && (
                <div className="notice line">
                  Member access is paused.
                  {owner && (
                    <button
                      className="btn ghost"
                      onClick={() => save({ type: 'pause', paused: false })}
                    >
                      Resume organization
                    </button>
                  )}
                </div>
              )}
              {owner ? (
                <>
                  <div className="p-tabs" role="group" aria-label="Organization sections">
                    {['Licenses', 'Members', 'Tickets', 'Pilot reports', 'Activity'].map((s) => (
                      <button
                        key={s}
                        aria-pressed={s === tab}
                        onClick={() => {
                          select(s)
                          notify('')
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {tab === 'Licenses' ? (
                    <Licenses
                      view={v}
                      save={save}
                      demo={demo}
                      preferred={preferred}
                      members={() => select('Members')}
                    />
                  ) : tab === 'Members' ? (
                    <Members view={v} save={save} demo={demo} />
                  ) : tab === 'Tickets' ? (
                    <Tickets view={v} save={save} demo={demo} />
                  ) : tab === 'Pilot reports' ? (
                    <Reports
                      view={v}
                      save={save}
                      demo={demo}
                      options={options}
                      selected={recipient}
                      choose={pickRecipient}
                    />
                  ) : (
                    <History view={v} save={save} demo={demo} />
                  )}
                </>
              ) : (
                !v.paused &&
                (v.pending ? (
                  <section className="panel pad stack">
                    <h2>
                      <UsersRound /> Invitation to join
                    </h2>
                    <p>
                      You were invited as a {v.role}. This invitation expires {date(v.expires!)}.
                      The owner can see your account email, submissions and activity. Only accept if
                      you recognize this organization.
                    </p>
                    {v.beta ? (
                      <a
                        className="btn"
                        href={
                          '/beta?mode=' +
                          mode +
                          '&org=' +
                          encodeURIComponent(v.id) +
                          (options.as ? '&as=' + encodeURIComponent(options.as) : '')
                        }
                      >
                        Review beta invitation
                      </a>
                    ) : (
                      <Form
                        label="Accept invitation"
                        confirm="I recognize this organization and accept this role."
                        submit={() => save({ type: 'join', confirm: true })}
                      />
                    )}
                  </section>
                ) : v.role === 'reader' ? (
                  <>
                    <ReaderReport view={v} save={save} demo={demo} options={options} />
                    <Tickets view={v} save={save} demo={demo} />
                  </>
                ) : (
                  <>
                    <small>
                      <ShieldCheck size={18} />{' '}
                      {v.scope
                        ? v.scope + ' · Qualification through ' + date(v.validUntil!)
                        : 'The owner must check your qualifications before assigning cases.'}
                    </small>
                    <Reviews view={v} save={save} demo={demo} />
                  </>
                ))
              )}
            </>
          )}
        </fieldset>
        <div role="status" aria-live="polite" className="p-feedback">
          {busy && snapshot ? 'Updating…' : success}
        </div>
      </main>
    </div>
  )
}
