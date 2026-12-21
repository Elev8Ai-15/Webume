import { z } from 'zod'
import { check, type Mode, type Studio } from './studio.ts'
import { canInvoice, day, localAction, plans, stage, type Plan } from './billing.ts'
import type { Grant, Organization, Member } from './partners.ts'

export const categories = ['Packaging', 'Quality', 'Operations', 'Retail', 'Service'] as const
const id = z.string().min(1).max(80)
const confirm = z.literal(true)
const card = z
  .object({
    headline: z.string().trim().min(6).max(90),
    overview: z.string().trim().min(20).max(320),
    category: z.enum(categories),
  })
  .strict()
export const marketActions = [
  card.extend({ type: z.literal('publishListing'), id, confirm }).strict(),
  z.object({ type: z.literal('hideListing'), id }).strict(),
  z
    .object({
      type: z.literal('order'),
      listing: id,
      plan: z.enum(['pilot', 'team']),
      simulate: z.boolean(),
      confirm,
    })
    .strict(),
  z.object({ type: z.literal('cancelOrder'), id }).strict(),
  z.object({ type: z.literal('resolveOrder'), id, accept: z.boolean(), confirm }).strict(),
] as const
export type Listing = z.infer<typeof card> & { id: string }
export type Order = {
  id: string
  reader: string
  listing: string
  plan: Plan
  at: number
  bill?: string
  closed?: 'Declined' | 'Cancelled'
}
type MarketAction = z.infer<(typeof marketActions)[number]>
type Inspect = (s: Studio, o: Organization, g: Grant, now: number) => string
function visible(s: Studio, o: Organization, now: number, inspect: Inspect) {
  return o.grants.filter((g) => g.listing && inspect(s, o, g, now) === 'Active')
}
export function marketChange(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  a: MarketAction,
  mode: Mode,
  now: number,
  inspect: Inspect,
) {
  const log = (detail: string) => o.log.unshift({ by: m?.email ?? 'Owner', at: now, detail })
  const orders = (o.orders ??= [])
  if (a.type === 'publishListing' || a.type === 'hideListing') {
    const g = o.grants.find((g) => g.id === a.id)
    check(!m && g, 'Only the owner may manage listings.')
    if (a.type === 'hideListing') {
      check(g.listing, 'Listing already hidden.')
      log('Removed listing · ' + g.listing.headline)
      delete g.listing
    } else {
      check(
        !g.listing && inspect(s, o, g, now) === 'Active',
        'An active license without a listing is required.',
      )
      check(
        !g.source.startsWith('contrib-'),
        'Contributor permission is limited to this team. Marketplace listing is unavailable.',
      )
      g.marketplace = true
      g.listing = {
        id: crypto.randomUUID(),
        headline: a.headline,
        overview: a.overview,
        category: a.category,
      }
      log('Listed for organization readers · ' + a.headline)
    }
    return
  }
  const current = visible(s, o, now, inspect)
  const available = (listing: string) => current.some((g) => g.listing?.id === listing)
  function invoice(order: Order, simulate: boolean) {
    localAction(o, { type: 'invoice', plan: order.plan }, mode, now)
    order.bill = o.billing!.bills[0].id
    if (simulate) localAction(o, { type: 'collect', id: order.bill, confirm: true }, mode, now)
  }
  if (a.type === 'order') {
    check(m?.role === 'reader' && available(a.listing), 'Choose an available listing as a reader.')
    check(!a.simulate || mode === 'sample', 'Simulated checkout is restricted to Sample.')
    check(
      canInvoice(o, now) &&
        orders.length < 80 &&
        (o.billing?.bills.length ?? 0) < 60 &&
        !orders.some((x) => !x.closed && !x.bill && x.reader === m.id && available(x.listing)),
      'Check your current plan or pending request.',
    )
    const order: Order = {
      id: crypto.randomUUID(),
      reader: m.id,
      listing: a.listing,
      plan: a.plan,
      at: now,
    }
    if (a.simulate) invoice(order, true)
    orders.unshift(order)
    log((a.simulate ? 'Simulated checkout · ' : 'Requested access · ') + plans[a.plan].label)
    return
  }
  const order = orders.find((x) => x.id === a.id)
  check(order && !order.closed && !order.bill, 'This request is already closed.')
  if (a.type === 'cancelOrder') {
    check(m?.id === order.reader, 'Only the requesting reader may cancel.')
    order.closed = 'Cancelled'
  } else {
    check(!m, 'Only the owner may review requests.')
    if (a.accept) {
      check(
        !o.paused &&
          available(order.listing) &&
          o.members.some((v) => v.id === order.reader && !v.removed && v.joined),
        'Check listing and membership availability.',
      )
      invoice(order, false)
    } else order.closed = 'Declined'
  }
  log((order.closed ?? 'Opened invoice') + ' · ' + plans[order.plan].label)
}

export function marketView(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  now: number,
  inspect: Inspect,
) {
  const allowed = !m || !!(m.joined && !m.removed && !o.paused && m.role === 'reader')
  const listings = allowed
    ? visible(s, o, now, inspect).map((g) => {
        const c = s.cases.find((c) => c.id === g.source)!
        const expert = o.members.find((v) => v.id === g.expert)!
        return {
          ...g.listing!,
          model: c.model,
          revision: g.revision,
          reviewed: g.decision!.at,
          remaining: g.license!.limit - g.license!.used,
          until: Math.min(g.license!.until, expert.qualification!.until),
        }
      })
    : []
  const bills = o.billing?.bills ?? []
  const latest = bills.find((v) => !v.voided)
  const orders = allowed
    ? (o.orders ?? [])
        .filter((x) => !m || x.reader === m.id)
        .map((x) => {
          const member = o.members.find((v) => v.id === x.reader)
          const item = listings.find((l) => l.id === x.listing)
          const bill = bills.find((b) => b.id === x.bill)
          return {
            id: x.id,
            plan: x.plan,
            at: x.at,
            headline: item?.headline,
            by: !m ? member?.email : undefined,
            status:
              x.closed ??
              (bill ? stage(bill, o, now) : !item || member?.removed ? 'Unavailable' : 'Requested'),
          }
        })
    : []
  return {
    listings,
    orders,
    canOrder:
      allowed &&
      !o.paused &&
      canInvoice(o, now) &&
      (!m || (o.orders?.length ?? 0) < 80) &&
      (o.billing?.bills.length ?? 0) < 60,
    plan: allowed ? latest?.plan : undefined,
    funded: !!(
      allowed &&
      latest &&
      stage(latest, o, now) === 'Active' &&
      (latest.provider !== 'stripe' || (latest.checked ?? 0) > now - day)
    ),
  }
}
