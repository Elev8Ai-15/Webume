'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  RefreshCw,
  ArrowUpRight,
  ShieldCheck,
  Receipt,
  CheckCircle2,
  Circle,
  Mail,
  CreditCard,
  Clock3,
} from 'lucide-react'
import type { CommercialAction } from '@/domain/commerce'
import type { BetaSnapshot } from '@/domain/beta-store'
import type { BetaInput, BetaAction, BetaTeam } from '@/domain/beta'
import type { Mode } from '@/domain/studio'
import { plans, type Plan } from '@/domain/billing'
import { date, dollars, Ask } from '../shared'
const link = (mode: Mode, org?: string) =>
  '/commerce?mode=' + mode + (org ? '&org=' + encodeURIComponent(org) : '')
const stamp = (at: number) => date(at) + ' · ' + new Date(at).toISOString().slice(11, 16) + ' UTC'
type Pay = (action: CommercialAction) => void
type Sheet = NonNullable<BetaTeam['commerce']>
type Row = NonNullable<Sheet['terms']>[number]
function Start({
  demo,
  go,
  existing,
}: {
  demo: boolean
  existing?: Plan
  go: (plan: Plan) => void
}) {
  const [plan, pick] = useState<Plan>(existing === 'pilot' ? 'team' : 'pilot')
  return (
    <div className="bt-columns">
      <section className="bt-card">
        <div className="bt-kicker">
          <CreditCard />
          {demo ? 'Payment rehearsal' : 'Controlled accounts'}
        </div>
        <h2>{demo ? 'Choose a plan' : 'Start with a named buyer'}</h2>
        <p>
          {demo
            ? 'Try checkout, a failed verification and a refund on a fictional team. The buyer, reviewer and case license are prepared for you.'
            : 'Your payment desk opens when you create a controlled team or join one as the assigned buyer. Each team needs a qualified reviewer and active case coverage.'}
        </p>
        {demo ? (
          <>
            <div className="bt-plans" role="group" aria-label="Rehearsal plan">
              {(['pilot', 'team'] as const).map((k) => (
                <button
                  key={k}
                  disabled={existing === k}
                  aria-pressed={plan === k}
                  onClick={() => pick(k)}
                >
                  <span>
                    {plans[k].label}
                    {k === plan && <CheckCircle2 size={18} />}
                  </span>
                  <strong>{dollars(plans[k].cents)}</strong>
                  <small>
                    {plans[k].uses} matches · {k === 'pilot' ? '30 days' : 'monthly'}
                  </small>
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => go(plan)}>
              Start payment rehearsal
            </button>
          </>
        ) : (
          <div className="actions">
            <a className="btn" href="/rollout?mode=personal">
              Customer rollout
            </a>
            <a className="link" href="/commerce?mode=sample">
              Try the rehearsal
            </a>
          </div>
        )}
      </section>
      <section className="bt-card bt-intro">
        <ShieldCheck />
        <h2>Before matching opens</h2>
        <div className="bt-item">
          <CreditCard />
          <div>
            <b>Confirm the buyer</b>
            <small>Only the assigned reader can open a real checkout.</small>
          </div>
        </div>
        <div className="bt-item">
          <Receipt />
          <div>
            <b>Verify the payment</b>
            <small>Webume checks the actual payment record before making uses available.</small>
          </div>
        </div>
        <div className="bt-item">
          <ShieldCheck />
          <div>
            <b>Enable matching</b>
            <small>
              The owner controls access. A refund or failed verification can lock it again.
            </small>
          </div>
        </div>
      </section>
    </div>
  )
}
function Transaction({ t, c, pay, checkout }: { t: Row; c: Sheet; pay: Pay; checkout?: string }) {
  const term = t.id
  const sim = (event: Extract<CommercialAction, { kind: 'simulate' }>['event']) =>
    pay({ kind: 'simulate', term, event })
  const total = dollars(t.cents)
  const price = total + (t.plan === 'team' ? ' per month' : ' once')
  const active = c.current === term
  const demo = c.demo
  return (
    <section className="bt-card">
      <div className="line">
        <div className="bt-kicker">
          <Receipt size={19} />
          {plans[t.plan].label} · {term.slice(0, 8).toUpperCase()}
        </div>
        <span className="ro-tag" data-active={t.status === 'Active'}>
          {t.status}
        </span>
      </div>
      <div className="cm-amount">
        {total} <small>USD{t.plan === 'team' ? ' · monthly' : ' · one time'}</small>
      </div>
      {t.paid ? (
        <p>
          {plans[t.plan].uses - t.remaining} of {plans[t.plan].uses} uses consumed · Term end{' '}
          {date(t.until!)} UTC
          {t.stop ? ' · Renewal stopped' : ''}
        </p>
      ) : (
        <p>
          {plans[t.plan].uses} matches ·{' '}
          {t.plan === 'pilot' ? '30 days from payment' : 'Renews monthly until canceled'}
        </p>
      )}
      {t.checked && <small>Last verified {stamp(t.checked)}</small>}
      {t.failed && (
        <p role="alert" className="cm-warn">
          Verification failed. Matching stays locked until a fresh check succeeds.
        </p>
      )}
      {t.refund && (
        <p>
          Refund · {t.refund}
          {t.refund === 'Requested'
            ? ' · Check the provider before retrying.'
            : t.refund === 'Failed'
              ? ' · Matching is on hold. Review the refund in Stripe.'
              : ''}
        </p>
      )}
      {t.refunded > 0 && (!t.refund || t.refund === 'Confirmed') && (
        <p>
          Refunded {dollars(t.refunded)} · Net {dollars(t.cents - t.refunded)}
        </p>
      )}
      {t.disputed && <p className="cm-warn">Disputed payment. Matching is on hold.</p>}
      {active && !t.paid && !c.canStart && !t.started && (
        <small>
          {c.owner
            ? 'Waiting for the approved buyer to open checkout.'
            : 'Ask the owner to refresh the account and license checks.'}
        </small>
      )}
      <div className="actions">
        {active &&
          c.canStart &&
          !checkout &&
          (demo ? (
            <button
              className="btn"
              onClick={() => pay({ kind: 'checkout', confirm: true, cents: t.cents, term })}
            >
              Open sample checkout
            </button>
          ) : (
            <Ask
              label={t.started ? 'Reopen Stripe checkout' : 'Prepare Stripe checkout'}
              button={'Continue · ' + price}
              run={() => pay({ kind: 'checkout', confirm: true, cents: t.cents, term })}
            />
          ))}
        {active && checkout && !t.paid && (
          <a className="btn" href={checkout} rel="noreferrer">
            Continue to Stripe · {price}
            <ArrowUpRight size={18} />
          </a>
        )}
        {demo && t.started && !t.paid && (
          <button className="btn" onClick={() => sim('paid')}>
            Simulate confirmed payment
          </button>
        )}
        {demo && t.refund === 'Pending' && (
          <button className="btn" onClick={() => sim('refundConfirmed')}>
            Confirm sample refund
          </button>
        )}
        {(t.paid || t.started) && t.status !== 'Void' && (
          <button className="link" onClick={() => pay({ kind: 'reconcile', term })}>
            {demo ? 'Run sample reconciliation' : 'Reconcile payment'}
          </button>
        )}
        {active && c.canStop && (
          <Ask
            label="Stop renewal"
            button="Stop at term end"
            run={() => pay({ kind: 'stopRenewal', term, confirm: true })}
          />
        )}
        {t.canRefund && (
          <Ask
            label={t.refund ? 'Review retry' : 'Full refund'}
            button={'Confirm ' + (demo ? 'sample ' : '') + total + ' refund'}
            run={() => pay({ kind: 'refund', term, cents: t.cents, confirm: true })}
          />
        )}
      </div>
      {active && c.canStop && (
        <small>
          Stop recurring billing before refunding the current payment. Stopping alone preserves the
          paid term.
        </small>
      )}
      {t.canRefund && (
        <small>
          A full refund returns this payment to the original method and puts matching on hold.
        </small>
      )}
      {demo && t.paid && !t.refund && (
        <div className="actions cm-sim">
          {!t.failed && (
            <button className="link" onClick={() => sim('failure')}>
              Simulate failed check
            </button>
          )}
          {t.disputed ? (
            <button className="link" onClick={() => sim('restored')}>
              Resolve sample dispute
            </button>
          ) : (
            <button className="link" onClick={() => sim('disputed')}>
              Simulate dispute
            </button>
          )}
        </div>
      )}
    </section>
  )
}
function Dashboard({
  team: t,
  state,
  save,
}: {
  team: BetaTeam
  state: BetaSnapshot
  save: (cmd: BetaAction) => void
}) {
  const c = t.commerce
  const base = '?mode=' + state.mode + '&org=' + t.id
  if (!c)
    return (
      <section className="bt-card">
        <h2>Payment access is unavailable</h2>
        <a className="link" href={'/beta' + base}>
          Review membership
        </a>
      </section>
    )
  const pay: Pay = (action) => save({ type: 'commercial', action })
  const email = c.email
  const plan = c.plan ? plans[c.plan] : null
  return (
    <div className="bt-work">
      <section className="bt-hero">
        <div>
          <div className="bt-kicker">
            {c.owner ? 'Owner' : 'Assigned buyer'} · {t.scope}
          </div>
          <h2>{t.name}</h2>
          {c.buyer && <small>Buyer · {c.buyer}</small>}
        </div>
        <strong>
          <ShieldCheck />
          {t.allowed ? 'Matching open' : 'Matching locked'}
        </strong>
      </section>
      <div className="bt-columns">
        <div className="bt-stack">
          {c.checks && (
            <section className="bt-card">
              <h2>Commercial approval</h2>
              <p>
                Review the team before replacing its unused test invoice. Only a fresh controlled
                team with enough licensed uses can switch to commercial billing.
              </p>
              {c.checks.map((x) => (
                <div key={x.title} className="bt-check" data-ok={x.ok}>
                  {x.ok ? (
                    <CheckCircle2 size={19} aria-label="Passed" />
                  ) : (
                    <Circle size={19} aria-label="Pending" />
                  )}
                  <div>
                    {x.title}
                    {x.detail && <small>{x.detail}</small>}
                  </div>
                </div>
              ))}
              {c.authorize && c.invoice && plan ? (
                <div className="bt-next">
                  <p>
                    This permanently closes the unused test invoice. The buyer still needs to
                    complete payment.
                  </p>
                  <Ask
                    label={'Authorize ' + plan.label + ' checkout'}
                    button={
                      'Confirm ' + dollars(plan.cents) + (plan.recurring ? ' monthly' : ' once')
                    }
                    run={() =>
                      pay({
                        kind: 'authorize',
                        invoice: c.invoice!,
                        cents: plan.cents,
                        confirm: true,
                      })
                    }
                  />
                </div>
              ) : (
                <small>
                  Finish the outstanding checks in Customer rollout and Private beta. A team with
                  test payments or checkout history cannot switch.
                </small>
              )}
            </section>
          )}
          {c.terms?.map((row) => (
            <Transaction key={row.id} t={row} c={c} checkout={state.checkout} pay={pay} />
          ))}
          {c.owner && (
            <section className="bt-card">
              <h2>Matching access</h2>
              <p>
                {t.allowed
                  ? 'The team can start new matches.'
                  : c.canEnable
                    ? 'The payment and access checks passed.'
                    : c.enabled
                      ? 'Matching will resume when the outstanding checks clear.'
                      : 'Matching requires a verified payment, current case coverage and owner approval.'}
              </p>
              {c.canEnable && (
                <button
                  className="btn"
                  onClick={() => save({ type: 'setBeta', confirm: true, enabled: true })}
                >
                  Enable matching
                </button>
              )}
              {c.enabled && (
                <Ask
                  label="Suspend matching"
                  button="Confirm suspension"
                  run={() => save({ type: 'setBeta', confirm: true, enabled: false })}
                />
              )}
              <div className="actions">
                <a className="link" href={'/beta' + base}>
                  Private beta
                </a>
                <a className="link" href={'/rollout' + base}>
                  Customer rollout
                </a>
              </div>
            </section>
          )}
        </div>
        <div className="bt-stack">
          <section className="bt-card">
            <h2>Payment checks</h2>
            <div className="bt-item">
              <Clock3 />
              <div>
                <b>
                  {c.lastRun
                    ? c.lastRun.ok
                      ? 'Reconciled'
                      : 'Review required'
                    : 'Awaiting verification'}
                </b>
                <small>
                  {c.lastRun
                    ? (c.lastRun.automatic ? 'Scheduled' : 'On demand') +
                      ' · ' +
                      stamp(c.lastRun.at)
                    : 'A checkout return alone cannot unlock matching.'}
                </small>
                {c.owner && (
                  <small>
                    {c.demo
                      ? 'Manual rehearsal'
                      : c.monitor
                        ? 'Automatic checks enabled · Verify the schedule separately'
                        : 'Automatic checks off'}
                  </small>
                )}
              </div>
            </div>
            {email && (
              <div className="bt-item">
                <Mail />
                <div>
                  <b>Invitation email</b>
                  <small>
                    {c.demo
                      ? 'Simulation'
                      : email.enabled
                        ? 'Approved recipients only'
                        : 'Sending disabled'}
                  </small>
                  <small>
                    {email.verified
                      ? c.demo
                        ? 'Simulated domain verified'
                        : 'Sender domain verified'
                      : email.checked
                        ? 'Domain needs review'
                        : email.available
                          ? 'Domain check available'
                          : 'Domain settings missing'}
                  </small>
                  {email.available && (
                    <button className="link" onClick={() => pay({ kind: 'checkSender' })}>
                      {c.demo ? 'Simulate sender verification' : 'Check sender domain'}
                    </button>
                  )}
                </div>
              </div>
            )}
            {!c.owner && (
              <a className="link" href={'/beta' + base}>
                Return to your team
              </a>
            )}
          </section>
          {c.events && (
            <section className="bt-card">
              <h2>Payment activity</h2>
              {c.events.map((item, i) => (
                <div className="bt-item" key={i}>
                  <div>
                    {item.detail}
                    <small>{stamp(item.at)}</small>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
export default function Payments() {
  const [state, set] = useState<BetaSnapshot>()
  const [mode, choose] = useState<Mode>('personal')
  const [busy, wait] = useState(true)
  const [error, warn] = useState('')
  const [newPlan, add] = useState(false)
  const lock = useRef(false)
  const load = useCallback(async (input: BetaInput, returned = false) => {
    if (lock.current) return
    lock.current = true
    wait(true)
    warn('')
    choose(input.mode)
    const read = async (payload: BetaInput) => {
      const body = { ...payload, commerce: true }
      let res = await fetch('/api/beta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'beta' },
        body: JSON.stringify(body),
        cache: 'no-store',
      })
      if (res.status === 401 && payload.mode === 'sample' && process.env.NODE_ENV === 'development')
        res = (await import('../beta/preview')).preview(body)
      const result = (await res.json()) as BetaSnapshot & { message?: string }
      if (!res.ok || result.mode !== payload.mode)
        throw Error(
          result.message ?? 'Unable to confirm this payment. Refresh to verify the latest status.',
        )
      return result
    }
    try {
      let snapshot = await read(input)
      const c = snapshot.team?.commerce
      if (
        returned &&
        !c?.owner &&
        c?.current &&
        c.terms?.some((t) => t.started && !t.paid && t.id === c.current)
      ) {
        snapshot = await read({
          mode: input.mode,
          org: snapshot.team!.id,
          version: snapshot.version,
          cmd: { type: 'commercial', action: { kind: 'reconcile', term: c.current } },
        })
      }
      set(snapshot)
      add(false)
      history.replaceState(null, '', link(input.mode, snapshot.team?.id))
    } catch (e) {
      set(undefined)
      warn(e instanceof Error ? e.message : 'Refresh to check the payment record.')
    } finally {
      wait(false)
      lock.current = false
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    const q = new URLSearchParams(location.search)
    queueMicrotask(() => {
      if (!cancelled)
        void load(
          {
            mode: q.get('mode') === 'sample' ? 'sample' : 'personal',
            org: q.get('org') || undefined,
          },
          q.get('return') === 'success',
        )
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
  const demo = mode === 'sample'
  const t = state?.team
  // Demo requests share this list but do not consume either built-in rehearsal.
  const pilot = state?.list.some((team) => team.name.trim().toLowerCase() === 'juniper paper')
  const teamPlan = state?.list.some((team) => team.name.trim().toLowerCase() === 'elm paper')
  const refresh = () =>
    void load({
      mode,
      org: t?.id ?? (new URLSearchParams(location.search).get('org') || undefined),
    })
  const save = (cmd: BetaAction) => void load({ mode, org: t?.id, cmd, version: state?.version })
  return (
    <div className="partner bt cm">
      <header>
        <div className="wrap top">
          <a className="brand" href={'/?mode=' + mode}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="btn ghost" href={link(demo ? 'personal' : 'sample')}>
              {demo ? 'Personal' : 'Try sample'}
            </a>
            <button
              disabled={busy}
              className="link"
              aria-label="Refresh payments"
              onClick={refresh}
            >
              <RefreshCw size={20} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line bt-heading">
          <div>
            <div className="eyebrow">
              {demo ? 'Sample · No funds move' : 'Personal · Controlled billing'}
            </div>
            <h1>
              Payment <em>desk</em>
            </h1>
          </div>
          <div className="actions">
            {t && state && (
              <select
                disabled={busy}
                value={t.id}
                aria-label="Payment team"
                onChange={(e) => void load({ mode, org: e.target.value })}
              >
                {state.list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
            {t && demo && !newPlan && state && (!pilot || !teamPlan) && (
              <button disabled={busy} className="link" onClick={() => add(true)}>
                Try another plan
              </button>
            )}
            {newPlan && (
              <button className="link" onClick={() => add(false)}>
                Cancel
              </button>
            )}
          </div>
        </div>
        {error && (
          <div role="alert" className="error">
            {error}
            <div className="actions">
              <button className="link" onClick={refresh}>
                Refresh record
              </button>
              <a className="link" href={link(mode)}>
                All payment teams
              </a>
            </div>
          </div>
        )}
        <div role="status" className="bt-feedback">
          {busy ? 'Checking billing records…' : null}
        </div>
        {state && (
          <fieldset disabled={busy}>
            {!t || newPlan ? (
              <Start
                existing={pilot ? 'pilot' : teamPlan ? 'team' : undefined}
                demo={demo}
                go={(plan) =>
                  void load({
                    mode,
                    version: state.homeVersion,
                    cmd: {
                      type: 'sampleBeta',
                      controlled: true,
                      rehearsal: true,
                      plan,
                      confirm: true,
                    },
                  })
                }
              />
            ) : (
              <Dashboard key={t.id + state.version} team={t} state={state} save={save} />
            )}
          </fieldset>
        )}
        <div className="actions">
          <a className="link" href={'/?mode=' + mode}>
            Studio overview
          </a>
        </div>
      </main>
    </div>
  )
}
