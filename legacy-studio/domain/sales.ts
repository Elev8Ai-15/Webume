import { z } from 'zod'
import {
  day,
  freshPayment,
  held,
  left,
  localAction,
  numberOf,
  plans,
  stage,
  type Plan,
} from './billing.ts'
import { prepare } from './revenue.ts'
import { prepareTour } from './beta.ts'
import { betaEligibility } from './beta-eligibility.ts'
import { paymentLabel } from './commerce.ts'
import { change, type Organization } from './partners.ts'
import { check, type Studio, type Mode } from './studio.ts'
import type { Actor } from './store.ts'
import { setup } from './operations.ts'

export const channels = ['Direct', 'Referral', 'Event', 'Partner'] as const
const channel = z.enum(channels)
// Attribution is optional and has no authority over the verified payment or channel.
const entry = z.enum(['plans', 'retail', 'packaging'])
const id = z.string().uuid()
const plan = z.enum(['pilot', 'team'])
const confirm = z.literal(true)
const field = (min: number, max: number) => z.string().trim().min(min).max(max)
const cmd = z.discriminatedUnion('type', [
  z.object({ type: z.literal('startGuide'), confirm }).strict(),
  z.object({ type: z.literal('open'), host: field(2, 80), source: channel, confirm }).strict(),
  z.object({ type: z.literal('close'), id, confirm }).strict(),
  z.object({ type: z.literal('choose'), plan, entry: entry.optional(), confirm }).strict(),
  z
    .object({
      type: z.literal('submit'),
      plan,
      name: field(2, 70),
      company: field(2, 90),
      scope: field(2, 75),
      goal: field(12, 420),
      confirm,
    })
    .strict(),
  z
    .object({
      type: z.literal('reply'),
      id,
      decision: z.enum(['revise', 'decline']),
      note: field(5, 300),
      confirm,
    })
    .strict(),
  z
    .object({
      type: z.literal('approve'),
      controlled: z.literal(true).optional(),
      id,
      reviewer: z.string().trim().email().toLowerCase().max(200).optional(),
      confirm,
    })
    .strict(),
  z.object({ type: z.enum(['withdraw', 'join', 'checkout', 'refresh', 'stop']), confirm }).strict(),
])
export const salesRequest = z
  .object({
    mode: z.enum(['personal', 'sample']),
    buyer: z.enum(['service', 'retail', 'tour']).optional(),
    code: id.optional(),
    request: id.optional(),
    version: z.number().int().nonnegative().optional(),
    cmd: cmd.optional(),
  })
  .strict()
export type SalesInput = z.infer<typeof salesRequest>
export type SalesAction = z.infer<typeof cmd>
type Offer = { id: string; host: string; source: (typeof channels)[number]; expires: number }
type Lead = {
  id: string
  host: string
  account?: string
  email?: string
  source: Offer['source']
  plan: Plan
  entry?: z.infer<typeof entry>
  started: number
  submitted?: number
  updated: number
  name?: string
  company?: string
  scope?: string
  goal?: string
  note?: string
  status: 'Saved' | 'Requested' | 'Changes requested' | 'Declined' | 'Withdrawn' | 'Approved'
  org?: string
  bill?: string
  reader?: string
}
export type SalesBook = { leads: Lead[]; offers: Offer[] }
export type Visitor = { actor: Actor; host: string; source: Offer['source']; request?: string }
export const sampleBuyer = (buyer: NonNullable<SalesInput['buyer']>): Visitor => ({
  host: 'Webume sample studio',
  actor: {
    userId: 'sample-sales-' + buyer,
    email: buyer + '@example.org',
    fullName: buyer === 'tour' ? 'Jordan Lane' : buyer === 'service' ? 'Morgan Lee' : 'Alex Rivers',
  },
  source: buyer === 'tour' ? 'Direct' : buyer === 'service' ? 'Referral' : 'Event',
})
export function myLead(s: Studio, v: Visitor) {
  const l = s.sales?.leads.find(
    (x) =>
      x.account === v.actor.userId &&
      x.email === v.actor.email.toLowerCase() &&
      (!v.request || x.id === v.request),
  )
  check(!v.request || l, 'This request is unavailable.')
  return l
}
function provisioned(s: Studio, l: Lead) {
  const o = s.organizations.find((x) => x.id === l.org)
  const original = o?.billing?.bills.find((b) => b.id === l.bill)
  const member = o?.members.find((m) => m.id === l.reader && m.role === 'reader')
  check(o && member && original && original.plan === l.plan, 'Review the customer setup.')
  // Never expose a separate replacement order or allow a buyer to act on another subscription.
  const current = original.subscription
    ? (o.billing!.bills.find((b) => b.subscription === original.subscription && !b.voided) ??
      original)
    : original
  return { o, member, original, current }
}
export function billingTarget(
  s: Studio,
  v: Visitor,
  mode: Mode,
  action: 'checkout' | 'refresh' | 'stop',
) {
  const l = myLead(s, v)
  check(l?.status === 'Approved', 'A reviewed request is required.')
  const { o, member, current, original } = provisioned(s, l)
  check(!l.entry && !o.rollout, 'Open the Payment desk for this team.')
  check(
    !o.paused &&
      member.joined &&
      !member.removed &&
      (mode === 'sample' ||
        (member.account === v.actor.userId && member.email === v.actor.email.toLowerCase())),
    'Active reader access is required.',
  )
  const latest = o.billing!.bills.find((b) => !b.voided)
  check(
    current === latest &&
      !current.voided &&
      current.provider === (mode === 'sample' ? 'sample' : 'stripe') &&
      current.plan === l.plan &&
      current.cents === plans[l.plan].cents &&
      current.uses === plans[l.plan].uses,
    'Review this invoice with the owner.',
  )
  if (action === 'checkout')
    check(!current.paid && current === original, 'This test invoice has already been paid.')
  if (action === 'refresh')
    check(mode === 'personal' && (current.session || current.paid), 'Open the test checkout first.')
  if (action === 'stop')
    check(
      current.paid &&
        current.plan === 'team' &&
        !current.stop &&
        (mode === 'sample' || current.subscription),
      'There is no active renewal to stop.',
    )
  check(
    o.log.length < 796 && JSON.stringify(s).length < 596000,
    'Review workspace capacity before continuing.',
  )
  return { o, bill: current, request: l.id }
}
export function salesChange(
  s: Studio,
  mode: Mode,
  owner: Actor,
  v: Visitor | undefined,
  a: SalesAction,
  now: number,
): Organization | undefined {
  const book = (s.sales ??= { leads: [], offers: [] })
  const demo = mode === 'sample'
  const uid = () => crypto.randomUUID()
  if (!v) {
    if (a.type === 'startGuide') {
      check(demo, 'Use Sample to rehearse a purchase.')
      const customer = sampleBuyer('retail')
      check(!myLead(s, customer), 'Alex already has a request. Continue the saved request.')
      check(
        s.cases.some(
          (c) =>
            c.id === 'c1' &&
            c.version === 1 &&
            c.consent &&
            ['In review', 'Approved'].includes(c.status),
        ),
        'The original inventory case is unavailable. Choose another approved team.',
      )
      // Run the existing buyer and owner actions in a single sample revision.
      salesChange(s, mode, owner, customer, { type: 'choose', plan: 'pilot', confirm: true }, now)
      salesChange(
        s,
        mode,
        owner,
        customer,
        {
          type: 'submit',
          plan: 'pilot',
          name: 'Alex Rivers',
          company: 'Willow Retail',
          scope: 'Cycle count',
          goal: 'Find the cause of a recurring stock discrepancy at shift change.',
          confirm: true,
        },
        now,
      )
      const team = salesChange(
        s,
        mode,
        owner,
        undefined,
        { type: 'approve', id: myLead(s, customer)!.id, confirm: true },
        now,
      )
      salesChange(s, mode, owner, customer, { type: 'checkout', confirm: true }, now)
      return team
    }
    if (a.type === 'open') {
      check(!demo, 'Sample links are fictional.')
      const keep = book.offers.filter((x) => x.expires > now && x.source !== a.source)
      book.offers = [
        { id: uid(), host: a.host, source: a.source, expires: now + 14 * day },
        ...keep,
      ]
      return
    }
    if (a.type === 'close') {
      check(
        book.offers.some((x) => x.id === a.id),
        'Link unavailable.',
      )
      book.offers = book.offers.filter((x) => x.id !== a.id)
      return
    }
    check(a.type === 'reply' || a.type === 'approve', 'Open a customer link first.')
    const l = book.leads.find((x) => x.id === a.id)
    check(
      l?.status === 'Requested' && l.company && l.scope && l.email && l.account,
      'This request is no longer pending.',
    )
    if (a.type === 'reply') {
      l.status = a.decision === 'revise' ? 'Changes requested' : 'Declined'
      l.note = a.note
      l.updated = now
      return
    }
    check(demo ? !a.reviewer : !!a.reviewer, 'Choose an independent reviewer.')
    check(!!l.entry === !!a.controlled, 'Confirm the correct onboarding path.')
    const o =
      demo && l.entry
        ? prepareTour(s, l.plan, l.company, l.email, now)
        : prepare(
            s,
            mode,
            undefined,
            {
              type: 'onboard',
              name: l.company,
              scope: l.scope,
              plan: l.plan,
              confirm: true,
              ...(demo ? {} : { reader: l.email, reviewer: a.reviewer }),
            },
            now,
            owner,
          )!
    const reader = o.members.find((m) => m.role === 'reader')!
    if (!demo) reader.reservedFor = l.account
    if (l.entry) {
      o.beta ??= { created: now, enabled: false }
      o.rollout = { ...o.rollout, payer: reader.id, invoice: o.billing!.bills[0].id, intake: true }
    }
    l.org = o.id
    l.bill = o.billing!.bills[0].id
    l.reader = reader.id
    l.status = 'Approved'
    delete l.note
    l.updated = now
    return o
  }
  const l = myLead(s, v)
  if (a.type === 'choose') {
    check(
      !l &&
        !v.request &&
        !book.leads.some(
          (x) => x.account === v.actor.userId || x.email === v.actor.email.toLowerCase(),
        ),
      'A selection already exists for this account. Open My requests.',
    )
    check(book.leads.length < 80, 'This pilot has reached its prospect limit.')
    check(
      !demo || !!a.entry === (v.actor.userId === sampleBuyer('tour').actor.userId),
      'Use the appropriate sample buyer.',
    )
    book.leads.unshift({
      entry: a.entry,
      id: uid(),
      host: v.host,
      source: v.source,
      plan: a.plan,
      started: now,
      updated: now,
      account: v.actor.userId,
      email: v.actor.email.toLowerCase(),
      status: 'Saved',
    })
    return
  }
  check(l && (demo || v.request === l.id), 'Use your saved request.')
  if (a.type === 'withdraw') {
    check(l.status !== 'Approved', 'Manage approved accounts with the owner.')
    const { id, source, plan, started, submitted, entry } = l
    book.leads[book.leads.indexOf(l)] = {
      id,
      host: '',
      entry,
      source,
      plan,
      started,
      submitted,
      updated: now,
      status: 'Withdrawn',
    }
    return
  }
  if (a.type === 'submit') {
    check(
      l.status === 'Saved' || l.status === 'Changes requested',
      'This request is already in review or closed.',
    )
    check(!demo || !l.entry || a.scope === 'Atlas 40', 'This rehearsal uses the Atlas 40 case.')
    Object.assign(l, {
      plan: a.plan,
      name: a.name,
      company: a.company,
      scope: a.scope,
      goal: a.goal,
      submitted: l.submitted ?? now,
      updated: now,
      status: 'Requested',
    })
    delete l.note
    return
  }
  if (a.type === 'join') {
    check(!demo && !l.entry && l.status === 'Approved', 'An approved team invitation is required.')
    const { o, member } = provisioned(s, l)
    check(!member.removed && !o.paused, 'Reader access is unavailable.')
    change(s, o, member, { type: 'join', confirm: true }, v.actor, now, mode)
    return o
  }
  if (demo && (a.type === 'checkout' || a.type === 'stop')) {
    const { o, bill } = billingTarget(s, v, mode, a.type)
    localAction(
      o,
      { type: a.type === 'checkout' ? 'collect' : 'stop', id: bill.id, confirm: true },
      mode,
      now,
    )
    return
  }
  check(false, 'This action is unavailable.')
}

function record(s: Studio, l: Lead, mode: Mode, now: number, owner = false) {
  const {
    id,
    status,
    name,
    email,
    company,
    goal,
    scope,
    plan,
    started,
    submitted,
    updated,
    note,
    source,
  } = l
  const base = {
    entry: l.entry,
    id,
    status,
    name,
    email,
    company,
    goal,
    scope,
    plan,
    started,
    submitted,
    updated,
    note,
    source,
  }
  if (!l.org) return { ...base, order: undefined }
  const { o, member, current: b, original } = provisioned(s, l)
  const demo = mode === 'sample'
  const joined = !!(
    member.joined &&
    !member.removed &&
    (demo || (member.account === l.account && member.email === l.email))
  )
  const invite = !member.joined && !member.removed && member.expires > now
  if (l.entry) {
    check(o.rollout?.intake && o.rollout.payer === member.id, 'Review the assigned buyer.')
    const terms = o.commerce?.terms ?? []
    const active = terms.find((t) => !t.voided)
    const first = terms.findLast((t) => t.paid && t.provider === (demo ? 'sample' : 'live'))
    const funded = !!first && !held(first)
    const allowed = joined && betaEligibility(s, o, mode, now).allowed
    const runs = funded
      ? o.runs.filter((x) => x.bill === first?.id && x.grant && x.reader === member.id)
      : []
    const released = !!member.releasedAt && !member.removed
    const status = active ? paymentLabel(active, o, now) : 'Pending authorization'
    const visible = owner || joined
    return {
      ...base,
      order: {
        org: o.id,
        renewal: false,
        number: active && visible ? numberOf(active) : '',
        state: visible ? status : 'Awaiting membership',
        until: visible ? active?.until : undefined,
        stop: visible && !!active?.stop,
        remaining: active && visible ? left(o, active) : 0,
        paid: visible ? active?.paid : undefined,
        amount: original.cents,
        funded: visible && funded,
        firstUse: visible && runs.length > 0,
        firstReview: owner ? runs.some((x) => !!x.score) : undefined,
        confirmed: owner ? runs.some((x) => x.score?.accept) : undefined,
        joined,
        invite: released && invite,
        ready: allowed,
        paused: o.paused,
        canPay: false,
        canStop: false,
        canRefresh: false,
        onboarding: {
          released,
          removed: !!member.removed,
          authorized: visible && !!active,
          checkout: visible && terms.some((t) => !!t.session),
          settled:
            visible &&
            !!active?.paid &&
            !held(active) &&
            freshPayment(active, now) &&
            (active.plan === 'pilot' || active.subscriptionState === 'active'),
        },
      },
    }
  }
  const funded = !!original.paid && !held(original)
  const firstUse = funded && o.runs.some((x) => x.bill === original.id && x.grant)
  const firstReview =
    owner && funded && o.runs.some((x) => x.bill === original.id && x.grant && x.score)
  const confirmed =
    firstReview && o.runs.some((x) => x.bill === original.id && x.grant && x.score?.accept)
  const active = b === o.billing!.bills.find((x) => !x.voided)
  const state = stage(b, o, now)
  const access = active && !o.paused && joined
  const ready = access && state === 'Active' && freshPayment(b, now) && setup(s, o, now).licensed
  return {
    ...base,
    order: {
      onboarding: undefined,
      org: o.id,
      renewal: !!(joined && o.renewals?.[0]?.reader === member.id),
      number: numberOf(b),
      state,
      until: b.until,
      stop: !!b.stop,
      remaining: left(o, b),
      paid: b.paid,
      amount: original.cents,
      funded,
      firstUse,
      firstReview: owner ? firstReview : undefined,
      confirmed: owner ? confirmed : undefined,
      joined,
      invite,
      ready,
      paused: o.paused,
      canPay: access && !b.paid,
      canRefresh: !demo && access && !!(b.session || b.paid),
      canStop: access && !!b.paid && b.plan === 'team' && !b.stop && (demo || !!b.subscription),
    },
  }
}
type Row = ReturnType<typeof record>
function counts(rows: Row[]) {
  const saved = rows.length
  const requested = rows.filter((x) => x.submitted !== undefined).length
  const approved = rows.filter((x) => x.status === 'Approved').length
  const paid = rows.filter((x) => x.order?.funded)
  const funded = paid.length
  return {
    saved,
    requested,
    approved,
    funded,
    used: paid.filter((x) => x.order?.firstUse).length,
    reviewed: paid.filter((x) => x.order?.firstReview).length,
    confirmed: paid.filter((x) => x.order?.confirmed).length,
    cents: paid.reduce((n, x) => n + x.order!.amount, 0),
    rate: requested ? Math.round((100 * funded) / requested) : undefined,
  }
}
function pipeline(rows: Row[]) {
  const stages = counts(rows)
  return {
    ...stages,
    completed: rows.filter((r) => r.entry && r.entry !== 'plans').length,
    joined: rows.filter((r) => r.order?.joined).length,
    started: rows.filter((r) => r.order?.onboarding?.checkout).length,
    ready: rows.filter((r) => r.order?.ready).length,
  }
}
export function salesView(s: Studio, mode: Mode, v: Visitor | undefined, now: number) {
  if (v) {
    const l = myLead(s, v)
    return {
      kind: 'buyer' as const,
      host: l?.host ?? v.host,
      email: v.actor.email,
      name: v.actor.fullName,
      lead: l ? record(s, l, mode, now) : undefined,
    }
  }
  const rows = (s.sales?.leads ?? [])
    .map((l) => record(s, l, mode, now, true))
    .sort((a, b) => b.updated - a.updated)
  const intake = rows.filter((x) => x.entry)
  const sandbox = rows.filter((x) => !x.entry)
  return {
    kind: 'owner' as const,
    acquisition: {
      totals: pipeline(intake),
      channels: channels.map((source) => ({
        source,
        ...pipeline(intake.filter((r) => r.source === source)),
      })),
      examples: (['retail', 'packaging', 'plans'] as const).map((entry) => ({
        entry,
        ...pipeline(intake.filter((r) => r.entry === entry)),
      })),
    },
    rows,
    offers: (s.sales?.offers ?? []).filter((x) => x.expires > now),
    metrics: counts(sandbox),
    channels: channels.map((source) => ({
      source,
      ...counts(sandbox.filter((r) => r.source === source)),
    })),
    plans: (['pilot', 'team'] as const).map((plan) => ({
      plan,
      ...counts(sandbox.filter((r) => r.plan === plan)),
    })),
  }
}
export type SalesView = ReturnType<typeof salesView>
