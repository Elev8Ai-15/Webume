import { z } from 'zod'
import { check, type Mode, type Studio } from './studio.ts'
import {
  day,
  freshPayment as fresh,
  held,
  left,
  localAction,
  numberOf,
  plans,
  stage,
  createBill,
  pendingRenewal,
  termAvailable,
  type Plan,
  type Bill,
} from './billing.ts'
import type { Organization, Member } from './partners.ts'
import { customer } from './retention.ts'
import { practicePilot, renewalSample } from './revenue.ts'

export type Proposal = {
  id: string
  reader: string
  previous: string
  plan: Plan
  cents: number
  uses: number
  created: number
  expires: number
  accepted?: number
  invoice?: string
  ended?: { at: number; reason: 'Declined' | 'Withdrawn' | 'Cancelled' }
}

const org = z.string().trim().min(1).max(80)
const confirm = z.literal(true)
const target = { id: z.string().uuid(), confirm }
export const renewalRequest = z
  .object({
    mode: z.enum(['sample', 'personal']),
    org: org.optional(),
    as: z.literal('buyer').optional(),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .discriminatedUnion('type', [
        z.object({ type: z.literal('demo'), confirm }).strict(),
        z
          .object({
            type: z.literal('propose'),
            reader: org,
            plan: z.enum(['pilot', 'team']),
            confirm,
          })
          .strict(),
        z.object({ type: z.literal('withdraw'), ...target }).strict(),
        z.object({ type: z.literal('accept'), ...target }).strict(),
        z.object({ type: z.literal('decline'), ...target }).strict(),
        z.object({ type: z.literal('invoice'), ...target }).strict(),
        z.object({ type: z.literal('checkout'), ...target }).strict(),
        z.object({ type: z.literal('refresh'), ...target }).strict(),
        z.object({ type: z.literal('stop'), ...target }).strict(),
      ])
      .optional(),
  })
  .strict()
export type RenewalInput = z.infer<typeof renewalRequest>
export type RenewalCommand = NonNullable<RenewalInput['cmd']>
export const denied = 'This proposal is unavailable to this account.'
export function createRenewalDemo(s: Studio, mode: Mode, now: number) {
  check(mode === 'sample', 'Use Sample for the renewal walkthrough.')
  return practicePilot(s, mode, now - 30 * day, 'renewal')
}
const latest = (o: Organization) => o.billing?.bills.find((b) => !b.voided)
const joined = (m: Member) => m.role === 'reader' && !!m.joined && !!m.account && !m.removed
const listed = (b: Bill, mode: Mode) =>
  b.provider === (mode === 'sample' ? 'sample' : 'stripe') &&
  b.cents === plans[b.plan].cents &&
  b.uses === plans[b.plan].uses
function inspect(s: Studio, o: Organization, mode: Mode, now: number) {
  const p = o.renewals?.[0]
  const bills = o.billing?.bills ?? []
  const current = latest(o)
  const prior = bills.find((b) => b.id === p?.previous)
  const first = bills.find((b) => b.id === p?.invoice)
  // Follow a recurring test subscription only through bills belonging to this exact purchase.
  const bill = first?.subscription
    ? (bills.find((b) => b.subscription === first.subscription && !b.voided) ?? first)
    : first
  const c = customer(s, o, now)
  const eligible = o.members.filter(joined)
  const buyer = eligible.find((m) => m.id === p?.reader)
  const live = pendingRenewal(o, now)
  const terms = !!p && p.cents === plans[p.plan].cents && p.uses === plans[p.plan].uses
  const oldPaid = !!(prior?.paid && !held(prior) && prior.plan === 'pilot' && listed(prior, mode))
  const verified = !!(
    bill?.paid &&
    !held(bill) &&
    listed(bill, mode) &&
    bill.plan === p?.plan &&
    terms
  )
  const status = bill ? stage(bill, o, now) : undefined
  const blocked = o.paused || c.action.status === 'Blocked'
  const previousReady = oldPaid && prior === current && fresh(prior, now)
  const valid = !!(
    live &&
    buyer &&
    previousReady &&
    terms &&
    !blocked &&
    c.intent !== 'No renewal planned'
  )
  const activeInvoice = !!(
    bill &&
    current === bill &&
    listed(bill, mode) &&
    bill.plan === p?.plan &&
    terms &&
    p.accepted
  )
  const licensed = !!c.licenseEnd
  const priorNeedsCheck = !!(activeInvoice && !bill?.paid && (!oldPaid || !fresh(prior, now)))
  const canPay = !!(
    activeInvoice &&
    !blocked &&
    !priorNeedsCheck &&
    buyer &&
    !bill?.paid &&
    status === 'Open' &&
    licensed
  )
  const canInvoice = !!(
    valid &&
    p?.accepted &&
    termAvailable(o, now) &&
    licensed &&
    bills.length < 60
  )
  const canStop = !!(
    activeInvoice &&
    bill?.paid &&
    bill.plan === 'team' &&
    !bill.stop &&
    (mode === 'sample' || bill.subscription) &&
    buyer &&
    !o.paused
  )
  const canRefresh = !!(
    activeInvoice &&
    buyer &&
    !o.paused &&
    mode === 'personal' &&
    (bill?.session || bill?.paid)
  )
  const canCancel = !!(
    p &&
    !p.ended &&
    (live || (first && !first.voided && !first.session && !first.paid))
  )
  const ready = !!(
    activeInvoice &&
    verified &&
    !blocked &&
    licensed &&
    status === 'Active' &&
    bill &&
    fresh(bill, now)
  )
  const reason = () => {
    if (o.paused) return 'Resume this organization before proposing a new term.'
    if (live) return 'A proposal already reserves this term.'
    if (!current?.paid) return 'Settle or void the open invoice in Revenue first.'
    if (current.plan === 'team') return 'Manage the existing monthly Team subscription in Revenue.'
    if (blocked || held(current) || !listed(current, mode) || !fresh(current, now))
      return 'Resolve the billing checks in Revenue before proposing another term.'
    if (c.intent === 'No renewal planned')
      return 'The latest follow-up records a decision to end the pilot.'
    if (!c.ending && !termAvailable(o, now))
      return 'Proposals open in the final seven days, or when the allowance runs out.'
    if (!eligible.length) return 'A reader needs to join the organization first.'
    if (bills.length >= 60 || (o.renewals?.length ?? 0) >= 60)
      return 'This workspace has reached the term limit.'
  }
  return {
    p,
    first,
    prior,
    bill,
    current,
    c,
    buyer,
    eligible,
    live,
    valid,
    verified,
    status,
    licensed,
    canPay,
    priorNeedsCheck,
    canInvoice,
    canStop,
    canRefresh,
    canCancel,
    ready,
    reason: reason(),
  }
}

export function renewalChange(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  mode: Mode,
  cmd: RenewalCommand,
  now: number,
) {
  const d = inspect(s, o, mode, now)
  const { p, bill, first } = d
  const log = (detail: string) => o.log.unshift({ by: m?.email ?? 'Owner', at: now, detail })
  check(
    JSON.stringify(s).length < 596000 && o.log.length < 796,
    'Review workspace capacity before continuing.',
  )
  if (cmd.type === 'propose') {
    check(
      !m && !d.reason && d.current && d.eligible.some((x) => x.id === cmd.reader),
      d.reason ?? 'Select a joined customer as the owner.',
    )
    const plan = plans[cmd.plan]
    ;(o.renewals ??= []).unshift({
      id: crypto.randomUUID(),
      previous: d.current.id,
      reader: cmd.reader,
      plan: cmd.plan,
      cents: plan.cents,
      uses: plan.uses,
      created: now,
      expires: now + 14 * day,
    })
    log('Proposed ' + plan.label + ' after ' + numberOf(d.current))
    return
  }
  check(cmd.type !== 'demo' && p && cmd.id === p.id, denied)
  if (cmd.type === 'withdraw') {
    check(!m && d.canCancel, 'This proposal cannot be withdrawn. Check Revenue.')
    if (first) localAction(o, { type: 'void', id: first.id }, mode, now)
    p.ended = { at: now, reason: 'Withdrawn' }
    log('Withdrew renewal proposal')
    return
  }
  check(m && d.buyer === m && !o.paused, denied)
  if (cmd.type === 'decline') {
    check(d.canCancel, 'This proposal cannot be cancelled. Check the test payment.')
    if (first) localAction(o, { type: 'void', id: first.id }, mode, now)
    const reason = p.accepted ? 'Cancelled' : 'Declined'
    p.ended = { reason, at: now }
    log(reason + ' renewal proposal')
    return
  }
  if (cmd.type === 'accept') {
    check(d.valid && !p.accepted, 'Review the current proposal before accepting.')
    p.accepted = now
    log('Accepted ' + plans[p.plan].label + ' renewal proposal')
    return
  }
  if (cmd.type === 'invoice') {
    check(
      d.canInvoice && o.billing,
      'This term is not ready. Check the current allowance, payment and license.',
    )
    const next = createBill(p.plan, mode, now)
    o.billing.bills.unshift(next)
    p.invoice = next.id
    log('Opened renewal invoice ' + numberOf(next))
    return
  }
  check(
    bill &&
      (cmd.type === 'checkout' ? d.canPay : cmd.type === 'refresh' ? d.canRefresh : d.canStop),
    'Payment action unavailable. Check the latest term.',
  )
  if (mode === 'sample') {
    check(cmd.type !== 'refresh', 'This payment is simulated.')
    localAction(
      o,
      { type: cmd.type === 'checkout' ? 'collect' : 'stop', id: bill.id, confirm: true },
      mode,
      now,
    )
    return
  }
  return { type: cmd.type, id: bill.id }
}

function detail(s: Studio, o: Organization, m: Member | undefined, mode: Mode, now: number) {
  const d = inspect(s, o, mode, now)
  const { p, bill, current, c } = d
  if (m) check(!o.paused && d.buyer === m, denied)
  const status = () => {
    if (!p) return 'No offer'
    if (p.ended) return p.ended.reason
    if (d.first?.voided) return 'Void'
    if (bill) {
      if (bill.paid && d.verified)
        return d.ready
          ? 'Active'
          : d.status === 'Expired' || d.status === 'Used up'
            ? 'Finished'
            : 'Payment recorded'
      return held(bill) || d.priorNeedsCheck
        ? 'On hold'
        : bill.session
          ? 'Payment pending'
          : 'Invoiced'
    }
    if (!d.live) return 'Expired'
    if (!d.valid) return 'On hold'
    if (!p.accepted) return 'Awaiting approval'
    return d.canInvoice ? 'Approved' : 'Waiting'
  }
  const state = status()
  const offer = p
    ? {
        id: p.id,
        plan: p.plan,
        cents: p.cents,
        uses: p.uses,
        created: p.created,
        expires: p.expires,
        accepted: p.accepted,
        state,
        ended: p.ended?.at,
        closed: !!p.ended || !!d.first?.voided || (!p.invoice && !d.live),
        recipient: m ? undefined : d.buyer?.email,
        canAccept: !!m && d.valid && !p.accepted,
        canCancel: d.canCancel,
        canInvoice: !!m && d.canInvoice,
        canPay: !!m && d.canPay,
        priorNeedsCheck: d.priorNeedsCheck,
        canRefresh: !!m && d.canRefresh,
        canStop: !!m && d.canStop,
        waitingForTerm: !!(d.live && d.valid && p.accepted && !termAvailable(o, now)),
        ready: d.ready,
        paid: d.verified,
        invoice: bill
          ? {
              number: numberOf(bill),
              state: d.status,
              paid: bill.paid,
              until: bill.until,
              remaining: left(o, bill),
              stop: !!bill.stop,
              started: !!bill.session,
              stale: !!bill.paid && !fresh(bill, now),
            }
          : undefined,
      }
    : undefined
  return {
    id: o.id,
    name: o.name,
    scope: o.scope,
    owner: !m,
    paused: o.paused,
    sampleReader: mode === 'sample' ? d.buyer?.id : undefined,
    sampleBuyer: mode === 'sample' && !!d.buyer && !o.paused,
    licenseEnd: c.licenseEnd,
    termEnd: (p && !offer?.closed && !bill ? d.prior : current)?.until,
    offer,
    ownerData: m
      ? undefined
      : {
          members: d.eligible.map((x) => ({ id: x.id, email: x.email })),
          reason: d.reason,
          current: current
            ? {
                number: numberOf(current),
                plan: plans[current.plan].label,
                remaining: left(o, current),
                status: stage(current, o, now),
              }
            : undefined,
          confirmed: c.evidence.confirmed,
          graded: c.evidence.graded,
          intent: c.intent,
          paidTerms: c.history.length,
          history: (o.renewals ?? []).map((r) => {
            const b = o.billing?.bills.find((x) => x.id === r.invoice)
            return {
              id: r.id,
              at: r.created,
              plan: plans[r.plan].label,
              reference: b ? numberOf(b) : undefined,
              result:
                r.ended?.reason ??
                (b
                  ? stage(b, o, now)
                  : r.expires <= now
                    ? 'Expired'
                    : r.accepted
                      ? 'Approved'
                      : 'Offered'),
            }
          }),
        },
  }
}

export function renewalView(
  s: Studio,
  o: Organization | undefined,
  m: Member | undefined,
  mode: Mode,
  now: number,
) {
  const teams = m
    ? []
    : s.organizations.filter((x) => x.billing?.bills.length || x.renewals?.length)
  const selected = o ?? teams.find((x) => x.renewals?.length) ?? teams[0]
  return {
    mode,
    at: now,
    canDemo:
      mode === 'sample' &&
      !m &&
      s.organizations.length < 12 &&
      !s.organizations.some(
        (x) =>
          x.id === renewalSample.id || x.name.toLowerCase() === renewalSample.name.toLowerCase(),
      ) &&
      s.cases.some((x) => x.id === 'c0' && x.status === 'Approved' && x.consent),
    teams: teams.map((t) => ({ id: t.id, name: t.name })),
    team: selected ? detail(s, selected, m, mode, now) : undefined,
  }
}
export type RenewalView = ReturnType<typeof renewalView>
export type RenewalTeam = NonNullable<RenewalView['team']>
