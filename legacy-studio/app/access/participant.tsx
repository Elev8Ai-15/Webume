'use client'
import { RecordCard, Retire, VaultForm, Payouts } from './vault'
import { useState } from 'react'
import { BriefcaseBusiness, Feather, ShieldCheck, ArrowRight, FileText } from 'lucide-react'
import { ready } from '@/domain/operations'
import type { AccessView, AccessRequest } from '@/domain/access'
import { Ask } from '../shared'
import type { Submit } from './desk'

type Visitor = Extract<AccessView, { kind: 'applicant' }>
type Applicant = NonNullable<Visitor['application']>

function Outline({ a, submit, demo }: { a: Applicant; submit: Submit; demo: boolean }) {
  const p = a.pitch
  return (
    <section className="panel pad stack">
      <h2>Contributor outline</h2>
      <small>
        Share one redacted example from a closed incident. Your private studio, interviews and case
        notes stay separate.
      </small>
      {p && (
        <div className="gate-inset">
          <small>{p.state}</small>
          <b>{p.title}</b>
          <p>{p.summary}</p>
          {p.note && <small>Owner feedback · {p.note}</small>}
        </div>
      )}
      {(!p || p.state === 'Changes requested') && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new window.FormData(e.currentTarget)
            submit({
              type: 'pitch',
              title: String(f.get('title')),
              summary: String(f.get('summary')),
              confirm: true,
            })
          }}
        >
          <label>
            Outline title
            <input
              name="title"
              required
              minLength={5}
              maxLength={90}
              defaultValue={p?.title ?? (demo ? 'The handoff between shifts' : '')}
            />
          </label>
          <label>
            Redacted summary
            <textarea
              name="summary"
              required
              minLength={20}
              maxLength={500}
              rows={4}
              defaultValue={
                p?.summary ??
                (demo
                  ? 'Two shifts counted the same shipment. Comparing handoff times helped the team locate the duplicate.'
                  : '')
              }
            />
          </label>
          <label className="check">
            <input type="checkbox" required />I have permission to share this with the owner and
            removed private details.
          </label>
          <button className="btn">{p ? 'Resubmit outline' : 'Submit outline'}</button>
        </form>
      )}
      <small>
        Acceptance records feedback only. It does not publish, license or pay for this example.
      </small>
    </section>
  )
}

function Connect({
  a,
  submit,
  demo,
  enabled,
}: {
  a: Applicant
  submit: Submit
  demo: boolean
  enabled: boolean
}) {
  const r = a.verification
  return (
    <section className="panel pad stack">
      <h3>
        <ShieldCheck className="gold" /> Test onboarding
      </h3>
      {r && (
        <div className="gate-inset stack">
          <b>{ready(r) ? 'Test checks passed' : 'More information needed'}</b>
          <small>
            {demo ? 'Simulated' : 'Stripe test'} · {new Date(r.at).toLocaleString()}
          </small>
          {(
            [
              ['Account details', r.details],
              ['Transfers', r.transfers],
              ['Payouts', r.payouts],
              ['Requirements', r.requirements],
            ] as const
          ).map(([name, pass]) => (
            <small key={name} className="line">
              {name}
              <b>{pass ? 'Passed' : 'Review'}</b>
            </small>
          ))}
        </div>
      )}
      {demo ? (
        <button className="btn ghost" onClick={() => submit({ type: 'verify', confirm: true })}>
          Simulate account check
        </button>
      ) : !enabled ? (
        <p>Stripe test onboarding is unavailable. You can still submit an outline.</p>
      ) : !a.linked ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit({ type: 'connect', confirm: true })
          }}
        >
          <label className="check">
            <input type="checkbox" required />
            Create a US Stripe Express test account for this pilot. I will use fictional details
            only.
          </label>
          <button className="btn ghost">Create test account</button>
        </form>
      ) : (
        <>
          <small>
            Use only Stripe test data. Return here to check the result, even after completing the
            form.
          </small>
          <button className="btn" onClick={() => submit({ type: 'link', confirm: true })}>
            Continue on Stripe
          </button>
          <button className="btn ghost" onClick={() => submit({ type: 'verify', confirm: true })}>
            Check test account
          </button>
        </>
      )}
      <small>No money moves. These checks do not change any royalty destination.</small>
    </section>
  )
}

export function Participant({
  v,
  as,
  demo,
  connect,
  submit,
}: {
  v: Visitor
  as: AccessRequest['as']
  demo: boolean
  connect: boolean
  submit: Submit
}) {
  const a = v.application
  const [role, select] = useState(v.reservedRole ?? as ?? 'customer')
  const customer = (a?.role ?? role) === 'customer'
  const mode = demo ? 'sample' : 'personal'
  return (
    <>
      <section className="gate-hero">
        <div className="gate-watermark" aria-hidden>
          {customer ? <BriefcaseBusiness strokeWidth={0.7} /> : <Feather strokeWidth={0.7} />}
        </div>
        <div className="gate-copy">
          <span className="gate-label">
            <FileText />
            {v.paused
              ? 'Pilot paused'
              : a?.member
                ? 'Reader access active'
                : (a?.status ?? (v.open ? 'Applications open' : 'Registration closed'))}
          </span>
          <h2>{v.name}</h2>
          <p>
            {v.paused
              ? 'The owner has paused activity for this organization.'
              : a?.status === 'Pending'
                ? 'The owner will review your request. Return to this page for their decision.'
                : a?.status === 'Approved'
                  ? customer
                    ? 'Use your approved reader seat to work with closed incidents.'
                    : 'Share a short outline for private review.'
                  : a
                    ? 'This application is closed.'
                    : !v.open
                      ? demo
                        ? 'Switch to Owner and open registration first.'
                        : 'Ask the owner for a current registration link.'
                      : v.reservedRole
                        ? 'Your ' +
                          v.reservedRole +
                          ' link works once. The owner reviews your request before access begins.'
                        : 'Choose how you want to participate. The owner reviews every request.'}
          </p>
        </div>
      </section>
      {!a && v.open && (
        <div className="gate-columns">
          <form
            className="panel pad stack"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new window.FormData(e.currentTarget)
              submit({
                type: 'apply',
                role,
                name: String(f.get('name')),
                focus: String(f.get('focus')),
                confirm: true,
              })
            }}
          >
            <h2>{customer ? 'Customer' : 'Contributor'} registration</h2>
            {!demo && !v.reservedRole && (
              <label>
                Participation
                <select
                  value={role}
                  onChange={(e) =>
                    select(e.target.value === 'customer' ? 'customer' : 'contributor')
                  }
                >
                  <option value="customer">Customer · reader seat</option>
                  <option value="contributor">Contributor · share experience</option>
                </select>
              </label>
            )}
            <label>
              Display name
              <input
                name="name"
                required
                minLength={2}
                maxLength={70}
                autoComplete="name"
                defaultValue={demo ? (customer ? 'Alex West' : 'Sam Green') : ''}
              />
            </label>
            <label>
              Area of interest
              <textarea
                name="focus"
                required
                minLength={5}
                maxLength={180}
                rows={3}
                placeholder="A process or skill, without private details"
                defaultValue={
                  demo
                    ? customer
                      ? 'Reduce duplicate counts during shift handoffs.'
                      : 'Inventory controls and shift handoffs.'
                    : ''
                }
              />
            </label>
            <label className="check">
              <input type="checkbox" required />
              Share my name, account email and interest with this organization’s owner for review.
            </label>
            <button className="btn">
              Submit request <ArrowRight size={18} />
            </button>
          </form>
          <aside className="panel pad stack">
            <h3>{customer ? 'Reader access' : 'Contributor access'}</h3>
            <b>{v.email}</b>
            <p>
              {customer
                ? 'Once approved, activate your own reader seat to compare past incidents with licensed cases.'
                : 'Once approved, send a redacted outline for feedback and rehearse account setup.'}
            </p>
            <small>
              Choose one role per organization. Your account will not receive reviewer or billing
              access. No payment is required.
            </small>
          </aside>
        </div>
      )}
      {a && (
        <>
          <section className="panel pad stack">
            <div className="line">
              <h2>{a.name}</h2>
              <span className="gate-tag">{customer ? 'Customer' : 'Contributor'}</span>
            </div>
            <small>{a.email}</small>
            {a.focus && <p>{a.focus}</p>}
            {a.decision && (
              <div className="gate-inset">
                <small>Owner’s decision</small>
                {a.decision}
              </div>
            )}
            {a.status === 'Approved' &&
              customer &&
              !v.paused &&
              (a.member ? (
                <a
                  className="btn"
                  href={'/partners?mode=' + mode + '&org=' + v.id + (demo ? '&as=' + a.member : '')}
                >
                  Open reader desk <ArrowRight size={17} />
                </a>
              ) : (
                <button className="btn" onClick={() => submit({ type: 'activate', confirm: true })}>
                  Activate reader access
                </button>
              ))}
          </section>
          {a.release && (
            <div className="gate-columns">
              <section className="panel pad stack">
                <h2>Contribution vault</h2>
                <RecordCard record={a.release} />
                <Retire record={a.release} submit={submit} />
              </section>
              <Payouts record={a.release} />
            </div>
          )}
          {a.status === 'Approved' && !customer && !v.paused && (
            <div className="gate-columns">
              <div className="stack">
                {a.pitch?.state === 'Accepted' &&
                  (!a.release || a.release.current.status === 'Returned') && (
                    <VaultForm row={a} demo={demo} submit={submit} />
                  )}
                <Outline a={a} demo={demo} submit={submit} />
              </div>
              <aside className="stack">
                <Connect a={a} submit={submit} demo={demo} enabled={connect} />
                <a className="link" href={'/?mode=' + mode + '#vault'}>
                  Open my private vault <ArrowRight size={16} />
                </a>
              </aside>
            </div>
          )}
          {a.status !== 'Withdrawn' && (
            <section className="gate-foot stack">
              <small>
                Withdrawal ends reader access and retires shared cases and outlines. The
                organization keeps an account and activity record. A Stripe test account remains
                separate.
              </small>
              <Ask
                label="Withdraw application"
                button="Confirm withdrawal"
                run={() => submit({ type: 'withdraw', confirm: true })}
              />
            </section>
          )}
        </>
      )}
    </>
  )
}
