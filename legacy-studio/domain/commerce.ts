import { z } from 'zod'
import { check, type Mode, type Studio } from './studio.ts'
import { stage, left, day, nextMonth, plans, createBill, type Bill } from './billing.ts'
import type { Organization, Member } from './partners.ts'
import type { ServiceState } from './rollout.ts'
import { betaEligibility } from './beta-eligibility.ts'
import { inspect, norm } from './licenses.ts'

export type Term = Bill & {
  reserved?: number
  refund?: {
    requested: number
    id?: string
    state: 'Requested' | 'Pending' | 'Failed' | 'Confirmed'
  }
}
export type Commerce = {
  payer: string
  account: string
  price: string
  origin: string
  terms: Term[]
  lastRun?: { at: number; automatic: boolean; ok: boolean }
  events: { at: number; detail: string }[]
}
export type Readiness = {
  checkout: boolean
  buyers: string[]
  refunds: boolean
  monitor: boolean
  account?: string
  sender?: string
  requireSender?: boolean
}
const ref = z.string().uuid()
export const commerceCommand = z
  .object({
    type: z.literal('commercial'),
    action: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('checkSender') }).strict(),
      z
        .object({
          kind: z.literal('authorize'),
          invoice: ref,
          cents: z.number().int(),
          confirm: z.literal(true),
        })
        .strict(),
      z
        .object({
          kind: z.literal('checkout'),
          term: ref,
          cents: z.number().int(),
          confirm: z.literal(true),
        })
        .strict(),
      z.object({ kind: z.literal('reconcile'), term: ref }).strict(),
      z.object({ kind: z.literal('stopRenewal'), term: ref, confirm: z.literal(true) }).strict(),
      z
        .object({
          kind: z.literal('refund'),
          term: ref,
          cents: z.number().int(),
          confirm: z.literal(true),
        })
        .strict(),
      z
        .object({
          kind: z.literal('simulate'),
          term: ref,
          event: z.enum(['paid', 'failure', 'refundConfirmed', 'disputed', 'restored']),
        })
        .strict(),
    ]),
  })
  .strict()
export type CommercialAction = z.infer<typeof commerceCommand>['action']
export function logEvent(c: Commerce, at: number, detail: string) {
  c.events.unshift({ at, detail })
  c.events.length = Math.min(c.events.length, 40)
}
export const currentTerm = (o: Organization) => o.commerce?.terms.find((t) => !t.voided)
export function prerequisites(
  s: Studio,
  o: Organization,
  mode: Mode,
  now: number,
  services: ServiceState,
) {
  const demo = mode === 'sample'
  const p = services.payments
  const r = o.rollout
  const buyer = o.members.find(
    (m) =>
      m.id === r?.payer &&
      m.role === 'reader' &&
      m.account &&
      m.joined &&
      m.releasedAt &&
      m.betaAccepted &&
      !m.removed,
  )
  const invoice = o.billing?.bills.find((b) => b.id === r?.invoice)
  const plan = currentTerm(o)?.plan ?? invoice?.plan
  const probe = r?.probe
  const catalog =
    !!probe &&
    probe.at <= now &&
    probe.at > now - day &&
    probe.configuration === (demo ? 'sample' : services.configuration) &&
    probe.account &&
    probe.team &&
    probe.pilot
  const cases = o.grants.filter(
    (g) =>
      !g.marketplace &&
      inspect(s, o, g, now) === 'Active' &&
      s.cases.some((c) => c.id === g.source && norm(c.model) === norm(o.scope ?? '')),
  )
  const capacity = cases.reduce((n, g) => n + g.license!.limit - g.license!.used, 0)
  const license = !!plan && capacity >= plans[plan].uses
  const enabled = demo || !!(p?.checkout && p.monitor && p.refunds)
  const approved = !!buyer && (demo || !!p?.buyers.includes(buyer.email))
  const reviewer = o.members.some(
    (m) =>
      m.role === 'reviewer' &&
      m.account &&
      m.account !== buyer?.account &&
      m.betaAccepted &&
      m.joined &&
      !m.removed &&
      m.qualification &&
      m.qualification.until > now &&
      norm(m.qualification.scope) === norm(o.scope ?? ''),
  )
  const available =
    !o.paused && !!o.beta && !!r && enabled && approved && catalog && license && reviewer
  const clean =
    !!invoice &&
    !o.commerce &&
    !o.renewals?.length &&
    !o.runs.length &&
    o.billing?.bills.length === 1 &&
    !invoice.paid &&
    !invoice.session &&
    !invoice.voided &&
    invoice.cents === plans[invoice.plan].cents &&
    invoice.uses === plans[invoice.plan].uses &&
    invoice.provider === (demo ? 'sample' : 'stripe')
  return {
    buyer,
    invoice,
    reviewer,
    approved,
    enabled,
    license,
    capacity,
    catalog,
    plan,
    available,
    clean,
  }
}

export function authorize(
  s: Studio,
  o: Organization,
  mode: Mode,
  services: ServiceState,
  a: Extract<CommercialAction, { kind: 'authorize' }>,
  now: number,
  origin: string,
) {
  const gate = prerequisites(s, o, mode, now, services)
  const b = gate.invoice
  check(
    gate.available &&
      gate.clean &&
      b &&
      b.id === a.invoice &&
      b.cents === a.cents &&
      gate.buyer &&
      o.beta,
    'Verify the team, coverage, settings and unused invoice first.',
  )
  const term: Term = createBill(b.plan, mode, now)
  term.provider = mode === 'sample' ? 'sample' : 'live'
  const [, pilot, team] = services.configuration.split('/')
  b.voided = now
  o.beta.enabled = false
  o.commerce = {
    payer: gate.buyer.id,
    account: mode === 'sample' ? 'sample' : services.payments!.account!,
    price: mode === 'sample' ? 'sample' : b.plan === 'pilot' ? pilot : team,
    origin,
    terms: [term],
    events: [],
  }
  logEvent(o.commerce, now, 'Owner authorized ' + plans[b.plan].label + ' checkout')
}
export function canRefund(t: Term, latest: Term | undefined = t) {
  return (
    !!t.paid &&
    !t.refunded &&
    !t.disputed &&
    !t.failedAt &&
    !t.refund &&
    (t.plan === 'pilot' ||
      (!!t.subscription && t.subscription === latest?.subscription && !!latest.stop))
  )
}
export function paymentLabel(t: Term, o: Organization, now: number) {
  if (t.failedAt) return 'Verification failed'
  if (t.refund?.state === 'Failed') return 'Refund needs review'
  if (t.refundPending) return 'Refund pending'
  if (t.subscription && t.subscriptionState !== 'active' && stage(t, o, now) === 'Active')
    return 'Check subscription'
  if (
    t.paid &&
    !t.refunded &&
    !t.disputed &&
    t.provider === 'live' &&
    (!t.checked || t.checked <= now - day || t.checked > now)
  )
    return 'Verification due'
  if (!t.paid && t.reserved && !t.session) return 'Checkout unconfirmed'
  if (!t.paid && t.session && !t.voided) return 'Awaiting payment'
  return stage(t, o, now)
}
export function commerceView(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  mode: Mode,
  now: number,
  services: ServiceState,
) {
  if (!o.rollout) return
  const c = o.commerce
  const demo = mode === 'sample'
  const owner = !m
  const g = prerequisites(s, o, mode, now, services)
  const payer =
    !!m && m.id === c?.payer && m.role === 'reader' && !!m.joined && !m.removed && !!m.betaAccepted
  if (!owner && !payer) return
  const t = currentTerm(o)
  const sender = o.rollout.sender
  const p = services.payments
  const permitted = demo || !!p?.refunds
  const packagePlan = t?.plan ?? g.plan
  const state = betaEligibility(s, o, mode, now)
  const checks = [
    { title: 'Approved buyer', ok: g.approved },
    { title: 'Qualified reviewer', ok: g.reviewer },
    { title: 'Licensed uses', ok: g.license, detail: g.capacity + ' available' },
    { title: 'Account and prices', ok: g.catalog },
    { title: 'Checkout, refunds and monitoring', ok: g.enabled },
    { title: 'Unused test invoice', ok: g.clean },
  ]
  return {
    owner,
    demo,
    plan: packagePlan,
    buyer: owner ? g.buyer?.email : undefined,
    checks: owner && !c ? checks : undefined,
    invoice: owner && g.clean ? g.invoice?.id : undefined,
    authorize: owner && g.available && g.clean,
    canStart:
      !!t &&
      (!demo || !t.session) &&
      !t.paid &&
      !t.voided &&
      g.available &&
      (demo || payer) &&
      (!t.reserved || !!t.session || now < t.reserved + 22 * 3600000),
    canStop: !!t?.subscription && !!t.paid && !t.stop && t.subscriptionState !== 'canceled',
    canEnable: owner && !!c && state.ready && !o.beta?.enabled,
    enabled: owner && !!o.beta?.enabled,
    monitor: owner ? demo || !!p?.monitor : undefined,
    email: owner
      ? {
          enabled: demo || services.mail,
          available: demo || !!p?.sender,
          verified:
            !!sender &&
            sender.at > now - day &&
            sender.at <= now &&
            sender.source === (demo ? 'sample' : p?.sender) &&
            sender.ok,
          checked: sender?.at,
        }
      : undefined,
    events: owner ? c?.events.slice(0, 10) : undefined,
    lastRun: c?.lastRun,
    current: t?.id,
    terms: c?.terms.map((v) => ({
      id: v.id,
      plan: v.plan,
      cents: v.cents,
      status: paymentLabel(v, o, now),
      paid: v.paid,
      until: v.until,
      remaining: left(o, v),
      checked: v.checked,
      failed: v.failedAt,
      refunded: v.refunded,
      refund: v.refund?.state,
      disputed: !!v.disputed,
      started: !!v.session,
      stop: !!v.stop,
      canRefund:
        owner &&
        permitted &&
        (canRefund(v, t) ||
          !!(
            v.refund?.state === 'Requested' &&
            !v.refund.id &&
            now < v.refund.requested + 22 * 3600000
          )),
    })),
  }
}

export function rehearse(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  services: ServiceState,
  a: CommercialAction,
  now: number,
) {
  check(o.rollout && o.beta && !m, 'Use the sample owner for rehearsal.')
  if (a.kind === 'checkSender') {
    o.rollout.sender = { ok: true, at: now, source: 'sample' }
    return
  }
  if (a.kind === 'authorize') return authorize(s, o, 'sample', services, a, now, 'sample')
  const c = o.commerce,
    t = currentTerm(o)
  check(
    c && c.account === 'sample' && t && a.term === t.id && t.provider === 'sample',
    'Choose a current sample term.',
  )
  switch (a.kind) {
    case 'checkout':
      check(!o.paused && !t.session && !t.paid && a.cents === t.cents, 'Choose an open checkout.')
      t.session = 'sample-' + t.id
      logEvent(c, now, 'Simulated checkout opened')
      return
    case 'reconcile':
      check(t.session, 'Open checkout first.')
      t.checked = now
      delete t.failedAt
      break
    case 'stopRenewal':
      check(t.subscription && t.paid && !t.stop, 'No renewal to stop.')
      t.stop = true
      logEvent(c, now, 'Renewal stopped at term end')
      return
    case 'refund':
      check(canRefund(t) && a.cents === t.cents, 'Stop renewal or resolve billing first.')
      t.refundPending = true
      t.refund = { requested: now, state: 'Pending' }
      logEvent(c, now, 'Full refund requested')
      return
    case 'simulate':
      check(t.session, 'Open checkout first.')
      if (a.event === 'paid') {
        check(!t.paid, 'Already settled.')
        t.paid = now
        t.until = t.plan === 'pilot' ? now + 30 * day : nextMonth(now)
        if (t.plan === 'team') {
          t.subscription = 'demo-' + t.id
          t.subscriptionState = 'active'
        }
      } else if (a.event === 'refundConfirmed') {
        check(t.refundPending && t.refund, 'No pending refund.')
        t.refund.state = 'Confirmed'
        t.refunded = t.cents
        delete t.refundPending
      } else {
        check(t.paid && !t.refunded && !t.refundPending, 'Complete a payment first.')
        if (a.event === 'disputed') t.disputed = true
        if (a.event === 'restored') t.disputed = false
      }
      if (a.event === 'failure') t.failedAt = now
      else {
        delete t.failedAt
        t.checked = now
      }
  }
  c.lastRun = { at: now, automatic: false, ok: !t.failedAt }
  logEvent(c, now, 'Rehearsal · ' + paymentLabel(t, o, now))
}
