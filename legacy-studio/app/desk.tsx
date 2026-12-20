'use client'
import { useState } from 'react'
import {
  Search,
  Coins,
  Download,
  BookCheck,
  ClipboardCheck,
  FilePenLine,
  LockKeyhole,
  History,
} from 'lucide-react'
import {
  date,
  total,
  currency,
  Icon,
  Badge,
  Blank,
  Outcome,
  Decision,
  Field,
  csv,
  type Tools,
} from './shared'
import type { Ticket } from '@/domain/studio'
export function Match({ u, id }: { u: Tools; id?: string }) {
  const c = u.db.cases.find((c) => c.id === id)
  const [form, set] = useState({
    buyer: '',
    ticket: '',
    model: c?.model ?? '',
    query: '',
    baseline: '',
  })
  const [minutes, time] = useState('')
  const field = (k: keyof typeof form, label: string, n: number) => (
    <Field
      required
      label={label}
      value={form[k]}
      max={n}
      large={n > 160}
      on={(v) => set({ ...form, [k]: v })}
    />
  )
  async function lock() {
    const r = await u.save(
      { type: 'match', ...form, minutes: Number(minutes) },
      'Match locked',
      true,
    )
    if (r) u.open({ kind: 'result', id: r.data.tickets[0].id })
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        lock()
      }}
    >
      <p className="notice">
        Historical comparisons only. Keep the known cause hidden until the match is locked. Supply a
        model and a clue beyond the symptom.
      </p>
      {u.mode === 'sample' && (
        <button
          className="link"
          type="button"
          onClick={() => {
            set({
              model: 'Atlas 40',
              buyer: 'Harbor',
              ticket: 'TEST-' + (u.db.tickets.length + 1),
              query:
                'Carton seams split on one shift. Creases followed the supplier batch across lines.',
              baseline: 'The issue appeared to be shift-specific.',
            })
            time('14')
          }}
        >
          Fill a sample ticket
        </button>
      )}
      <div className="two">
        {field('buyer', 'Buyer code', 32)}
        {field('ticket', 'Ticket ID', 48)}
      </div>
      {field('model', 'Equipment model or process', 75)}
      {field('query', 'Initial observation and clue', 1400)}
      {field('baseline', 'Usual answer before matching', 700)}
      <label>
        Usual review time in minutes
        <input
          type="number"
          value={minutes}
          min="0"
          step="0.1"
          max="10000"
          required
          onChange={(e) => time(e.target.value)}
        />
      </label>
      <button className="btn">
        <LockKeyhole />
        Lock and compare
      </button>
    </form>
  )
}
export function Result({ u, t }: { u: Tools; t: Ticket }) {
  const c = u.db.cases.find((c) => c.id === t.match)
  return (
    <div className="stack">
      <Outcome t={t} c={c} />
      {!t.score &&
        (u.mode === 'sample' ? (
          <>
            <h3>Simulate outcome review</h3>
            <Decision
              id={t.id}
              t={t}
              blocked={c?.status !== 'Approved'}
              send={(cmd) => u.save(cmd, 'Outcome saved')}
            />
          </>
        ) : (
          <button className="btn" onClick={() => u.open({ kind: 'invite', id: t.id })}>
            Assign outcome reviewer
          </button>
        ))}
    </div>
  )
}
export function Invite({ u, id }: { u: Tools; id: string }) {
  const [email, set] = useState(''),
    [url, link] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const r = await u.save({ type: 'invite', email, id }, 'Link created', true)
        if (r?.token) link(location.origin + '/#review=' + r.token)
      }}
    >
      <p>
        Only a different signed-in account with access to this site and this email can review the
        selected record. This deployment is owner-private. A link does not grant site access.
      </p>
      {!url ? (
        <>
          <label>
            Reviewer email
            <input required type="email" value={email} onChange={(e) => set(e.target.value)} />
          </label>
          <small>
            Links expire in 24 hours. A new link replaces the prior one. No email will be sent.
          </small>
          <button className="btn">Create review link</button>
        </>
      ) : (
        <label>
          Single-use link
          <input value={url} readOnly onFocus={(e) => e.target.select()} />
        </label>
      )}
    </form>
  )
}
import { comparison } from '@/domain/studio'
export function Desk({ u }: { u: Tools }) {
  const list = u.db.cases.filter((c) => c.status === 'In review'),
    ts = u.db.tickets
  const [buyer, set] = useState('')
  const scoped = ts.filter((t) => !buyer || t.buyer === buyer),
    scored = scoped.filter((t) => t.score),
    compare = comparison(scoped)
  return (
    <>
      <div className="bar">
        <h1>Review desk</h1>
        <button className="btn" onClick={() => u.open({ kind: 'match' })}>
          <Search />
          Test a match
        </button>
      </div>
      <p>Compare closed incidents with approved cases. No live equipment advice.</p>
      <p>
        <a href={'/partners?mode=' + u.mode}>Organization desk</a> · Manage licenses and independent
        reviews.
      </p>
      <div className="split">
        <div className="stack">
          <div className="bar">
            <h2>Historical tickets</h2>
            <select
              className="compact"
              aria-label="Buyer filter"
              value={buyer}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">All buyers</option>
              {Array.from(new Set(ts.map((t) => t.buyer))).map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div className="panel">
            {!ts.length && <Blank>Test an approved case against a past ticket.</Blank>}
            {scoped.map((t) => (
              <button
                key={t.id}
                className="caseRow"
                onClick={() => u.open({ kind: 'result', id: t.id })}
              >
                <span className="tile hue3">
                  <ClipboardCheck />
                </span>
                <span className="grow">
                  <b>
                    {t.model} · {t.ticket}
                  </b>
                  <small>
                    {t.buyer} · {date(t.at)}
                  </small>
                </span>
                <Badge
                  value={
                    t.score
                      ? t.score.accept
                        ? 'Credited'
                        : 'No credit'
                      : t.match
                        ? 'Matched'
                        : 'Declined'
                  }
                />
              </button>
            ))}
          </div>
        </div>
        <aside className="stack">
          <h2>Awaiting review</h2>
          <div className="panel">
            {!list.length ? (
              <Blank>No cases waiting.</Blank>
            ) : (
              list.map((c) => (
                <button
                  key={c.id}
                  className="caseRow"
                  onClick={() => u.open({ kind: 'detail', id: c.id })}
                >
                  <Icon item={c} />
                  <span className="grow">
                    <b>{c.title}</b>
                    <small>Review revision {c.version}</small>
                  </span>
                </button>
              ))
            )}
          </div>
          <div className="panel pad">
            <h3>Comparison</h3>
            <p>{scored.length} tickets scored</p>
            <div className="bar">
              <span>Usual correct</span>
              <b>{scored.filter((t) => t.score?.usual).length}</b>
            </div>
            <div className="bar">
              <span>Assisted correct</span>
              <b>{scored.filter((t) => t.score?.accept).length}</b>
            </div>
            <hr />
            <small>Median time when both were right · {compare.paired} pairs</small>
            <p>
              {compare.paired
                ? compare.usual + ' min usual / ' + compare.assisted + ' min assisted'
                : 'No matched pair yet.'}
            </p>
            {!buyer && <p>Cases reused by multiple buyers · {compare.repeated}</p>}
            <hr />
            <button
              className="link"
              disabled={!buyer}
              onClick={() =>
                csv(
                  [
                    [
                      'Ticket',
                      'Model',
                      'Usual answer',
                      'Usual min',
                      'Assisted case',
                      'Supporting clue',
                      'Limits',
                      'Outcome',
                      'Usual correct',
                      'Assisted correct',
                      'Assisted min',
                    ],
                    ...scoped.map((t) => {
                      const c = u.db.cases.find((c) => c.id === t.match)
                      return [
                        t.ticket,
                        t.model,
                        t.baseline,
                        t.minutes,
                        c?.title || 'Declined',
                        c?.clue || '',
                        c?.limits || '',
                        t.score?.note || 'Open',
                        String(t.score?.usual ?? ''),
                        String(t.score?.accept ?? ''),
                        t.score?.minutes ?? '',
                      ]
                    }),
                  ],
                  'Private-review',
                )
              }
            >
              <Download />
              Export buyer report
            </button>
            <small>Select one buyer to download their report.</small>
          </div>
        </aside>
      </div>
    </>
  )
}
export function Royalties({ u }: { u: Tools }) {
  const x = u.db,
    rows = x.credits.map((v) => ({
      v,
      c: x.cases.find((c) => c.id === v.source)!,
      t: x.tickets.find((t) => t.id === v.id)!,
    }))
  return (
    <>
      <div className="bar">
        <h1>Royalties</h1>
        <button
          disabled={!rows.length}
          className="btn ghost"
          onClick={() =>
            csv(
              [
                ['Test date', 'Case', 'Revision', 'Reference', 'Simulated USD'],
                ...rows.map(({ v, t, c }) => [
                  date(v.at),
                  c.title,
                  c.version,
                  t.ticket,
                  (v.cents / 100).toFixed(2),
                ]),
              ],
              'Webume-test-statement',
            )
          }
        >
          <Download />
          Export statement
        </button>
      </div>
      <div className="split">
        <div className="panel">
          <div className="bar pad">
            <h2>Credit history</h2>
            <small>USD · Simulation</small>
          </div>
          {!rows.length && <Blank>Verified trial uses will appear here.</Blank>}
          {rows.map(({ v, c, t }) => (
            <button
              className="caseRow"
              key={v.id}
              onClick={() => u.open({ kind: 'result', id: t.id })}
            >
              <Icon item={c} />
              <span className="grow">
                <b>{c.title}</b>
                <small>
                  {date(v.at)} · {t.ticket} · v{c.version}
                </small>
              </span>
              <b className="gold">+{currency(v.cents)}</b>
            </button>
          ))}
        </div>
        <aside className="panel pad">
          <Coins className="gold" />
          <h1>{currency(total(x))}</h1>
          <b>Simulated credits</b>
          <a className="link" href={'/revenue?mode=' + u.mode}>
            Revenue &amp; billing
          </a>
          <p>
            Each confirmed use models a $25 credit. These figures are for testing. No money is owed
            or transferred.
          </p>
          <hr />
          <div className="bar">
            Confirmed uses <b>{rows.length}</b>
          </div>
          <div className="bar">
            Distinct cases <b>{new Set(x.credits.map((e) => e.source)).size}</b>
          </div>
          <div className="bar">
            Actual payments <b>$0</b>
          </div>
        </aside>
      </div>
    </>
  )
}
export function Activity({ u, all = false }: { u: Tools; all?: boolean }) {
  const x = u.db
  const rows = [
    ...x.cases.map((c) => ({
      at: c.at,
      title:
        c.status === 'In review'
          ? 'Submitted for review'
          : c.status === 'Approved'
            ? 'Case approved'
            : c.status === 'Draft'
              ? 'Draft saved'
              : 'Case ' + c.status.toLowerCase(),
      sub: c.title,
      icon: c.status === 'Draft' ? FilePenLine : BookCheck,
      id: c.id,
      kind: 'detail' as const,
    })),
    ...x.tickets.map((t) => ({
      at: t.score?.at ?? t.at,
      title: t.score?.accept
        ? 'Test royalty credited'
        : t.score
          ? 'Outcome recorded'
          : t.match
            ? 'Match locked'
            : 'Match declined',
      sub: t.score?.accept ? x.cases.find((c) => c.id === t.match)?.title : t.model,
      icon: t.score?.accept ? Coins : History,
      id: t.id,
      kind: 'result' as const,
    })),
  ].sort((a, b) => b.at - a.at)
  return (
    <div className="feed">
      {!rows.length && <Blank>Your first saved case will appear here.</Blank>}
      {rows.slice(0, all ? undefined : 4).map((r) => (
        <button key={r.id} onClick={() => u.open({ kind: r.kind, id: r.id })}>
          <span className="event">
            <r.icon size={18} />
          </span>
          <span className="grow">
            <b>{r.title}</b>
            <small>{r.sub}</small>
          </span>
          <small>{date(r.at).split(',')[0]}</small>
        </button>
      ))}
    </div>
  )
}
