'use client'
import { NamedSeats } from './seats'
import { RecordCard } from './vault'
import { useState } from 'react'
import {
  Check,
  Copy,
  DoorOpen,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  ArrowUpRight,
} from 'lucide-react'
import type { AccessView } from '@/domain/access'
import { ready } from '@/domain/operations'
import { Ask, date } from '../shared'
import type { Submit } from './desk'
type Owner = Extract<AccessView, { kind: 'admin' }>
type Item = Owner['rows'][number]
const pending = (r: Item) => r.status === 'Pending' || r.pitch?.state === 'Submitted'

const needsOwner = (r: Item) =>
  pending(r) || (r.release?.current.status === 'In review' && !r.release.requested)

function Review({
  r,
  submit,
  paused,
  desk,
}: {
  r: Item
  submit: Submit
  paused: boolean
  desk: string
}) {
  const pitch = r.pitch?.state === 'Submitted'
  return (
    <article className="gate-row stack">
      <div className="line">
        <div>
          <h3>{r.name}</h3>
          <small>
            {r.role === 'customer' ? 'Customer' : 'Contributor'} · {date(r.at)} UTC
          </small>
        </div>
        <span className="gate-tag">{r.member ? 'Active reader' : r.status}</span>
      </div>
      <div>
        <b>{r.email}</b>
        {r.focus && <p>{r.focus}</p>}
      </div>
      {r.decision && <small>Decision · {r.decision}</small>}
      {r.pitch && (
        <div className="gate-inset">
          <small>{r.pitch.state}</small>
          <b>{r.pitch.title}</b>
          <p>{r.pitch.summary}</p>
          {r.pitch.note && <small>Feedback · {r.pitch.note}</small>}
        </div>
      )}
      {r.release && <RecordCard record={r.release} desk={desk} />}
      {r.verification && (
        <small>
          Test destination · {ready(r.verification) ? 'Checks passed' : 'Needs attention'}
        </small>
      )}
      {pending(r) && !paused && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            const note = String(new window.FormData(event.currentTarget).get('note') || '')
            const accept = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
            if (!accept) return
            submit(
              pitch
                ? { type: 'review', id: r.id, note, accept: accept === 'yes', confirm: true }
                : { type: 'decide', id: r.id, note, approve: accept === 'yes', confirm: true },
            )
          }}
        >
          <label>
            {pitch ? 'Outline feedback' : 'Decision note'}
            <textarea
              name="note"
              required
              minLength={4}
              maxLength={250}
              rows={2}
              placeholder="Visible to this applicant"
            />
          </label>
          <small>
            {pitch
              ? 'Acceptance leaves the outline private. Case approval and licensing are separate.'
              : r.role === 'customer'
                ? 'Approval lets this account activate one reader seat.'
                : 'Approval allows private outlines and test onboarding.'}
          </small>
          <div className="actions">
            <button type="submit" value="yes" className="btn">
              <Check size={17} />
              {pitch ? 'Accept outline' : 'Approve request'}
            </button>
            <button type="submit" value="no" className="btn ghost">
              {pitch ? 'Request changes' : 'Decline request'}
            </button>
          </div>
        </form>
      )}
      {r.status === 'Approved' && (
        <Ask
          label="Revoke access"
          button="Confirm revocation"
          run={() => submit({ type: 'revoke', id: r.id, confirm: true })}
        />
      )}
    </article>
  )
}

export function Admin({
  v,
  demo,
  submit,
  sandbox,
}: {
  v: Owner
  demo: boolean
  submit: Submit
  sandbox: boolean
}) {
  const [copy, setCopy] = useState('Copy link')
  const [filter, select] = useState('All')
  const link = !demo && v.open && v.gate ? location.origin + '/access#join=' + v.gate.code : ''
  const mode = demo ? 'sample' : 'personal'
  if (v.beta)
    return (
      <section className="panel pad stack">
        <h2>Invitation only</h2>
        <p>{v.name} is a private beta team. Manage its named invitations in the beta workspace.</p>
        <a className="btn" href={'/beta?mode=' + mode + '&org=' + encodeURIComponent(v.id)}>
          Private beta
        </a>
      </section>
    )
  const rows = v.rows
    .filter(
      (x) => filter === 'All' || (filter === 'To review' ? needsOwner(x) : x.status === filter),
    )
    .sort((a, b) => Number(needsOwner(b)) - Number(needsOwner(a)))
  return (
    <>
      <section className="gate-hero">
        <div className="gate-watermark" aria-hidden>
          <KeyRound strokeWidth={0.7} />
        </div>
        <div className="gate-copy">
          <span className="gate-label">
            {v.open ? <DoorOpen /> : <LockKeyhole />}
            {v.paused
              ? 'Pilot paused'
              : v.open
                ? 'Registration open'
                : v.seats.length
                  ? 'Named links only'
                  : 'Registration closed'}
          </span>
          <h2>{v.name}</h2>
          <p>
            {v.paused
              ? 'Resume the organization to accept requests. You can still remove access.'
              : v.open
                ? demo
                  ? 'Switch to Customer or Contributor above to send a fictional request. Return as Owner to review it.'
                  : 'Only signed-in visitors with site access can apply. You review each request before access begins.'
                : v.seats.length
                  ? 'Only the reserved email and role can submit each request. Cancel unused links below to restore general registration.'
                  : demo
                    ? 'Create a named link below for one fictional account, or open general registration to try both roles.'
                    : 'Use a named link below for one account, or open registration to all site visitors for seven days. No email is sent.'}
          </p>
          {link && (
            <div className="actions gate-link">
              <input
                readOnly
                value={link}
                aria-label="Registration link"
                onFocus={(e) => e.target.select()}
              />
              <button
                className="btn ghost"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link)
                    setCopy('Copied')
                  } catch {
                    setCopy('Select and copy manually')
                  }
                }}
              >
                <Copy size={16} />
                {copy}
              </button>
            </div>
          )}
          <div className="actions">
            {!v.paused && !v.open && !v.seats.length && (
              <button className="btn" onClick={() => submit({ type: 'open', confirm: true })}>
                <DoorOpen size={17} />
                Open registration
              </button>
            )}
            {v.open && v.gate && <small>Closes {new Date(v.gate.expires).toLocaleString()}</small>}
            {!!v.gate && (
              <Ask
                label="Close registration"
                button="Confirm closure"
                run={() => submit({ type: 'close', confirm: true })}
              />
            )}
          </div>
        </div>
      </section>
      {!v.open && <NamedSeats seats={v.seats} paused={v.paused} demo={demo} submit={submit} />}
      <div className="gate-columns">
        <section className="panel pad">
          <div className="line">
            <h2>Review queue</h2>
            <select
              aria-label="Filter applications"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {['All', 'To review', 'Approved', 'Declined', 'Withdrawn', 'Revoked'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {!rows.length && (
            <div className="gate-blank">
              <UserRound />
              <h3>{v.rows.length ? 'No matching requests' : 'No requests yet'}</h3>
              <small>
                {v.rows.length
                  ? 'Choose a different filter.'
                  : 'New applications and outlines will appear here.'}
              </small>
            </div>
          )}
          {rows.map((row) => (
            <Review
              desk={'/partners?mode=' + mode + '&org=' + v.id}
              key={row.id}
              r={row}
              paused={v.paused}
              submit={submit}
            />
          ))}
        </section>
        <aside className="stack">
          <div className="panel pad stack">
            <h3>Participation</h3>
            {(
              [
                ['To review', v.rows.filter(needsOwner).length],
                ['Active readers', v.rows.filter((r) => r.member).length],
                [
                  'Approved contributors',
                  v.rows.filter((r) => r.role === 'contributor' && r.status === 'Approved').length,
                ],
              ] as const
            ).map(([label, n]) => (
              <div className="line gate-stat" key={label}>
                {label}
                <b>{n}</b>
              </div>
            ))}
            <a className="link" href={'/partners?mode=' + mode + '&org=' + v.id}>
              Team and activity <ArrowUpRight size={17} />
            </a>
          </div>
          <section className="panel pad stack">
            <h3>
              <ShieldCheck className="gold" /> Stripe sandbox
            </h3>
            <small>
              {demo
                ? 'Sample checks use fictional data.'
                : sandbox
                  ? 'Test credentials configured. Check the connection without moving funds.'
                  : 'Disconnected. The owner must configure test credentials before onboarding.'}
            </small>
            {v.probe && (
              <b>
                {demo ? 'Simulated' : 'Verified'} · {new Date(v.probe).toLocaleString()}
              </b>
            )}
            {(demo || sandbox) && !v.paused && (
              <button
                className="btn ghost"
                onClick={() => submit({ type: 'probe', confirm: true })}
              >
                {demo ? 'Simulate connection' : 'Check sandbox connection'}
              </button>
            )}
            <a className="link" href={'/revenue?mode=' + mode + '&org=' + v.id}>
              Revenue desk <ArrowUpRight size={17} />
            </a>
          </section>
        </aside>
      </div>
    </>
  )
}
