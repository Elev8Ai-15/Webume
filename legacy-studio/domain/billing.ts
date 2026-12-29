import { author, orgCases, payee, routed } from './contributions.ts'
import { checks, ledgerIssues, setup, type RecipientCheck } from './operations.ts'
import { z } from 'zod'
import { check, type Mode, type Studio } from './studio.ts'
import type { Organization } from './partners.ts'

export const plans = {
  pilot: { label: 'Pilot', cents: 50000, uses: 5, term: '30 days', recurring: false },
  team: { label: 'Team', cents: 90000, uses: 12, term: '1 month', recurring: true },
} as const
export type Plan = keyof typeof plans
export const day = 86400000
export const royalty = 2500
export type Bill = {
  id: string
  plan: Plan
  created: number
  provider: 'sample' | 'stripe' | 'live'
  refundPending?: boolean
  cents: number
  uses: number
  paid?: number
  until?: number
  voided?: number
  stop?: boolean
  refunded: number
  disputed?: boolean
  session?: string
  subscription?: string
  remoteInvoice?: string
  charge?: string
  checked?: number
  failedAt?: number
  renewalEdits?: number
  subscriptionState?: string
}
export type Distribution = {
  run: string
  bill: string
  at: number
  cents: number
  ref: string
  checked?: number
  failedAt?: number
}
export type BatchResult = {
  at: number
  trigger: 'manual' | 'automatic' | 'scheduled'
  invoices: number
  transfers: number
  failed: number
}
export type Account = {
  bills: Bill[]
  distributions: Distribution[]
  automatic?: boolean
  audit?: BatchResult
  lastScheduled?: number
  scan?: { at: number; verified: number; failed: number }
  recipient?: RecipientCheck
}
const id = z.string().min(1).max(80)
const confirm = z.literal(true)
export const billingCommand = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('onboard'),
      name: z.string().trim().min(2).max(90),
      scope: z.string().trim().min(2).max(75),
      plan: z.enum(['pilot', 'team']),
      reader: z.string().trim().toLowerCase().email().max(200).optional(),
      reviewer: z.string().trim().toLowerCase().email().max(200).optional(),
      confirm,
    })
    .strict(),
  z.object({ type: z.literal('resume'), id, confirm }).strict(),
  z.object({ type: z.literal('dispute'), id, open: z.boolean(), confirm }).strict(),
  z.object({ type: z.literal('automatic'), enabled: z.boolean() }).strict(),
  z.object({ type: z.literal('reconcile'), dueOnly: z.boolean() }).strict(),
  z.object({ type: z.literal('recipient') }).strict(),
  z.object({ type: z.literal('practice') }).strict(),
  z.object({ type: z.literal('invoice'), plan: z.enum(['pilot', 'team']) }).strict(),
  z.object({ type: z.literal('void'), id }).strict(),
  z.object({ type: z.literal('collect'), id, confirm }).strict(),
  z.object({ type: z.literal('refund'), id, confirm }).strict(),
  z.object({ type: z.literal('stop'), id, confirm }).strict(),
  z.object({ type: z.literal('renew'), id, confirm }).strict(),
  z.object({ type: z.literal('checkout'), id, confirm }).strict(),
  z.object({ type: z.literal('sync'), id }).strict(),
  z.object({ type: z.literal('distribute'), id, confirm }).strict(),
])
export const billingRequest = z
  .object({
    mode: z.enum(['sample', 'personal']),
    orgId: id.optional(),
    cmd: billingCommand.optional(),
    version: z.number().int().nonnegative().optional(),
  })
  .strict()
export type BillingCommand = z.infer<typeof billingCommand>
export const numberOf = (b: Bill) => 'WU-' + b.id.slice(0, 8).toUpperCase()
export const left = (o: Organization, b: Bill) =>
  b.uses - o.runs.filter((r) => r.bill === b.id).length
export const held = (b: Bill) =>
  !!(b.voided || b.refunded || b.refundPending || b.disputed || b.failedAt)
export const freshPayment = (b: Bill, now: number) =>
  b.provider === 'sample' || (!!b.checked && b.checked <= now && b.checked > now - day)
export function stage(b: Bill, o: Organization, now: number) {
  if (b.voided) return 'Void'
  if (b.disputed) return 'Disputed'
  if (b.refundPending) return 'Refund pending'
  if (b.refunded) return b.refunded === b.cents ? 'Refunded' : 'Partial refund'
  if (b.failedAt) return 'Check failed'
  if (!b.paid) return 'Open'
  if (!b.until || b.until <= now) return 'Expired'
  if (!left(o, b)) return 'Used up'
  return 'Active'
}
export function nextMonth(time: number) {
  const d = new Date(time),
    date = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + 1)
  const end = new Date(d)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  d.setUTCDate(Math.min(date, end.getUTCDate()))
  return d.getTime()
}
export function activeBill(o: Organization, now: number) {
  const bills = o.commerce?.terms ?? o.billing?.bills
  const current = bills?.find((b) => !b.voided)
  if (!current) return undefined
  check(current.paid, 'Payment is pending. Ask the owner to settle or void the open invoice.')
  check(
    current && stage(current, o, now) === 'Active',
    'No funded uses remain for this organization. Contact the owner.',
  )
  check(freshPayment(current, now), 'Ask the owner to refresh Stripe payment status.')
  return current
}
export function permitted(o: Organization, bill?: string) {
  if (!bill) return true
  const b = (o.commerce?.terms ?? o.billing?.bills)?.find((v) => v.id === bill)
  return !!(b?.paid && !held(b))
}
export function pendingRenewal(o: Organization, now: number) {
  const p = o.renewals?.[0]
  return !!(p && !p.ended && !p.invoice && p.expires > now)
}
export function canInvoice(o: Organization, now: number) {
  return !pendingRenewal(o, now) && termAvailable(o, now)
}
export function termAvailable(o: Organization, now: number) {
  if (o.commerce || o.rollout?.intake) return false
  const latest = o.billing?.bills.find((b) => !b.voided)
  if (!latest) return true
  if (!latest.paid || latest.disputed || latest.failedAt) return false
  if (latest.plan === 'team' && !latest.stop) return false
  return (
    stage(latest, o, now) !== 'Active' &&
    !(latest.plan === 'team' && !latest.refunded && latest.until! > now)
  )
}
export function createBill(plan: Plan, mode: Mode, now: number): Bill {
  const p = plans[plan]
  return {
    id: crypto.randomUUID(),
    plan,
    created: now,
    provider: mode === 'sample' ? 'sample' : 'stripe',
    cents: p.cents,
    uses: p.uses,
    refunded: 0,
  }
}
export function book(o: Organization, now: number, detail: string) {
  o.log.unshift({ by: 'Owner', at: now, detail })
}
export function recordDistribution(o: Organization, run: string, ref: string, now: number) {
  const r = o.runs.find((r) => r.id === run)
  const b = o.billing?.bills.find((b) => b.id === r?.bill)
  check(
    !o.paused &&
      b?.paid &&
      !held(b) &&
      r?.score?.accept &&
      routed(payee(o, run), b.provider === 'sample') &&
      !o.billing!.distributions.some((d) => d.run === run),
    'Royalty is unavailable, on hold or already distributed.',
  )
  o.billing!.distributions.unshift({ run, bill: b.id, at: now, cents: royalty, ref })
  book(o, now, 'Test distribution · ' + numberOf(b) + ' · ' + r.ticket)
}
export function localAction(o: Organization, a: BillingCommand, mode: Mode, now: number) {
  check(!o.rollout?.intake, 'Manage this request in Payments.')
  const account = (o.billing ??= { bills: [], distributions: [] })
  const bills = account.bills
  if (a.type === 'automatic') {
    check(account.automatic !== a.enabled || !a.enabled, 'Automatic checks already enabled.')
    account.automatic = a.enabled
    book(o, now, a.enabled ? 'Enabled automatic checks' : 'Stopped automatic checks')
    return
  }
  if (a.type === 'invoice') {
    check(
      !o.paused && canInvoice(o, now) && bills.length < 60,
      'Close the open plan before creating another invoice.',
    )
    const b = createBill(a.plan, mode, now)
    bills.unshift(b)
    book(o, now, 'Created ' + plans[b.plan].label + ' invoice · ' + numberOf(b))
    return
  }
  if (a.type === 'distribute') {
    check(mode === 'sample', 'Stripe test approval required.')
    recordDistribution(o, a.id, 'SIM-' + a.id, now)
    return
  }
  check('id' in a, 'Choose an invoice.')
  const b = bills.find((v) => v.id === a.id)
  check(b && !b.voided, 'Unknown or void invoice.')
  if (a.type === 'void') {
    check(
      !b.paid && !b.session,
      'A completed payment or open Stripe session cannot be voided here.',
    )
    b.voided = now
    book(o, now, 'Voided invoice · ' + numberOf(b))
    return
  }
  check(
    mode === 'sample' && b.provider === 'sample',
    'Only sample invoices support simulated payments.',
  )
  switch (a.type) {
    case 'collect':
      check(!o.paused && !b.paid, 'Invoice unavailable or already paid.')
      b.paid = now
      b.until = b.plan === 'team' ? nextMonth(now) : now + 30 * day
      book(o, now, 'Simulated collection · ' + numberOf(b))
      break
    case 'dispute':
      check(
        b.paid && !b.refunded && !!b.disputed !== a.open,
        'This payment cannot change dispute status.',
      )
      b.disputed = a.open
      book(o, now, (a.open ? 'Opened' : 'Resolved') + ' sample dispute · ' + numberOf(b))
      break
    case 'resume':
      check(
        !o.paused &&
          b.plan === 'team' &&
          b.stop &&
          b.paid &&
          b.until &&
          b.until > now &&
          !held(b) &&
          b === bills.find((v) => !v.voided),
        'This subscription cannot resume.',
      )
      b.stop = false
      book(o, now, 'Resumed sample renewal · ' + numberOf(b))
      break
    case 'refund':
      check(b.paid && !held(b), 'Only a paid invoice can be refunded once.')
      b.refunded = b.cents
      b.stop = true
      book(o, now, 'Simulated full refund · ' + numberOf(b))
      break
    case 'stop':
      check(
        b.plan === 'team' && b.paid && !b.stop && b === bills.find((v) => !v.voided),
        'No subscription to cancel.',
      )
      b.stop = true
      book(o, now, 'Stopped renewal · ' + numberOf(b))
      break
    case 'renew': {
      check(
        !o.paused &&
          b === bills[0] &&
          b.plan === 'team' &&
          !b.stop &&
          !held(b) &&
          b.until &&
          b.until <= now &&
          bills.length < 60,
        'Renewal is not due.',
      )
      const next = createBill('team', mode, now)
      if (b.subscription || o.renewals?.some((p) => p.invoice === b.id)) {
        b.subscription ??= 'sample-' + b.id
        next.subscription = b.subscription
      }
      next.paid = now
      next.until = nextMonth(now)
      bills.unshift(next)
      book(o, now, 'Simulated monthly renewal · ' + numberOf(next))
      break
    }
    default:
      check(false, 'Unsupported invoice action.')
  }
}
export function report(s: Studio, o: Organization, now: number) {
  const account = o.billing ?? { bills: [], distributions: [] }
  const bills = account.bills.map((b) => ({
    id: b.id,
    number: numberOf(b),
    plan: b.plan,
    cents: b.cents,
    uses: b.uses,
    remaining: left(o, b),
    created: b.created,
    paid: b.paid,
    until: b.until,
    state: stage(b, o, now),
    refunded: b.refunded,
    stop: b.stop,
    started: !!b.session,
    renewal: !!o.renewals?.some((p) => p.invoice === b.id),
    checked: b.checked,
    failedAt: b.failedAt,
    stale: !!b.paid && !held(b) && !freshPayment(b, now),
    subscriptionState: b.subscriptionState,
    canResume: !!(
      b.stop &&
      b.plan === 'team' &&
      !held(b) &&
      b.until &&
      b.until > now &&
      !o.paused &&
      (b.provider === 'sample' || b.subscriptionState === 'active')
    ),
    provider: b.provider,
    disputed: b.disputed,
  }))
  const awards = o.runs.flatMap((r) => {
    if (!r.bill || !r.score?.accept) return []
    const b = account.bills.find((v) => v.id === r.bill)
    const g = o.grants.find((v) => v.id === r.grant)
    const by = author(o, g?.source)
    const credit = (by?.vault ?? s).credits.find((v) => v.id === r.id)
    if (!b?.paid || !g || !credit || credit.source !== g.source) return []
    const d = account.distributions.find((v) => v.run === r.id)
    const status =
      held(b) || d?.failedAt
        ? d
          ? 'Review recovery'
          : 'On hold'
        : d
          ? 'Distributed'
          : !routed(by, b.provider === 'sample') || (by && o.paused)
            ? 'On hold'
            : 'Ready'
    return [
      {
        run: r.id,
        ticket: r.ticket,
        invoice: numberOf(b),
        contributor: by?.name,
        beneficiary: by?.id,
        source: orgCases(s, o).find((c) => c.id === g.source)?.title ?? 'Archived source',
        revision: g.revision,
        earned: r.score.at,
        status,
        cents: credit.cents,
        ref: d?.ref,
        at: d?.at,
      },
    ]
  })
  const gross = bills.reduce((n, b) => n + (b.paid ? b.cents : 0), 0)
  const refunds = bills.reduce((n, b) => n + b.refunded, 0)
  const remaining = awards.filter((v) => v.status === 'Ready').reduce((n, r) => n + r.cents, 0)
  const distributed = account.distributions.reduce((n, d) => n + d.cents, 0)
  const heldAmount = awards.filter((v) => v.status === 'On hold').reduce((n, d) => n + d.cents, 0)
  const pending = bills.filter((v) => v.state === 'Open').reduce((n, b) => n + b.cents, 0)
  const current = account.bills.find((b) => !b.voided)
  const monthly =
    current?.plan === 'team' &&
    current.paid &&
    current.paid <= now &&
    current.until &&
    current.until > now &&
    !current.stop &&
    !held(current) &&
    freshPayment(current, now) &&
    (current.provider === 'sample' || current.subscriptionState === 'active')
      ? current.cents
      : 0
  const flagged = awards
    .filter((v) => v.status === 'Review recovery')
    .reduce((n, v) => n + v.cents, 0)
  return {
    id: o.id,
    name: o.name,
    paused: o.paused,
    bills,
    awards,
    renewalPending: pendingRenewal(o, now),
    canInvoice: canInvoice(o, now),
    setup: setup(s, o, now),
    operations: {
      automatic: !!account.automatic,
      scan: account.scan,
      recipient: account.recipient,
      outstanding: checks(o, now).length,
      eligible: checks(o, now, true).length,
      issues: ledgerIssues(s, o, royalty),
      failed: bills.filter((b) => b.failedAt).length,
      stale: bills.filter((b) => b.stale).length,
    },
    metrics: {
      gross,
      refunds,
      pending,
      monthly,
      distributed,
      remaining,
      heldAmount,
      flagged,
      net: gross - refunds - distributed - remaining,
    },
    usage: {
      matched: o.runs.filter((r) => r.bill).length,
      reviewed: o.runs.filter((r) => r.bill && r.score).length,
      confirmed: awards.length,
    },
  }
}
export function portfolio(s: Studio, now: number) {
  return s.organizations.filter((o) => !o.rollout?.intake).map((o) => report(s, o, now))
}
export type Report = ReturnType<typeof report>
