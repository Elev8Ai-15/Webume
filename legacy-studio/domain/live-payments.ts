// Provider calls stay on the server. A hosted return URL is never proof of payment.
import { z } from 'zod'
import { check, type Studio } from './studio.ts'
import type { Organization, Member } from './partners.ts'
import { createBill, day, plans } from './billing.ts'
import {
  authorize,
  prerequisites,
  logEvent,
  currentTerm,
  canRefund,
  paymentLabel,
  type Term,
  type Commerce,
  type CommercialAction,
} from './commerce.ts'
import { serviceState, type RolloutSettings } from './rollout-services.ts'
import { partition, commit, load } from './store.ts'

const money = z.number().int().nonnegative()
const live = z.literal(true)
const usd = z.literal('usd')
const yes = z.literal(true)
const id = (prefix: string) => z.string().regex(new RegExp('^' + prefix + '[a-zA-Z0-9_]+$'))
const session = z.object({
  id: id('cs_live_'),
  livemode: live,
  mode: z.enum(['payment', 'subscription']),
  currency: usd,
  amount_total: money,
  client_reference_id: z.string(),
  status: z.enum(['open', 'expired', 'complete']),
  url: z.string().nullish(),
  payment_status: z.string(),
  payment_intent: id('pi_').nullish(),
  subscription: id('sub_').nullish(),
  invoice: id('in_').nullish(),
})
const charge = z.object({
  id: id('ch_'),
  livemode: live,
  paid: yes,
  captured: yes,
  disputed: z.boolean(),
  amount: money,
  amount_refunded: money,
  currency: usd,
  created: money,
  payment_intent: id('pi_'),
})
const subscription = z.object({
  id: id('sub_'),
  livemode: live,
  status: z.string(),
  latest_invoice: id('in_'),
  cancel_at_period_end: z.boolean(),
  items: z.object({
    has_more: z.literal(false),
    data: z
      .array(z.object({ quantity: z.literal(1), price: z.object({ id: id('price_') }) }))
      .length(1),
  }),
})
const refund = z.object({
  id: id('re_'),
  charge: id('ch_'),
  status: z.enum(['pending', 'requires_action', 'succeeded', 'failed', 'canceled']),
  amount: money,
  currency: usd,
})
const mismatch = 'Provider details do not match this payment. Check the Stripe record.'
function client(env: RolloutSettings, request: typeof fetch) {
  return async function call<T>(
    path: string,
    schema: z.ZodType<T>,
    write?: { key: string; fields: Record<string, string> },
  ) {
    const res = await request('https://api.stripe.com/v1/' + path, {
      method: write ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
      headers: {
        'Stripe-Version': '2025-09-30.clover',
        Authorization: 'Bearer ' + env.STRIPE_COMMERCE_KEY,
        ...(write
          ? {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Idempotency-Key': 'webume-commerce-v1-' + write.key,
            }
          : {}),
      },
      body: write ? new URLSearchParams(write.fields).toString() : undefined,
    })
    check(res.ok, 'Provider unavailable. Recheck before retrying.')
    const parsed = schema.safeParse(await res.json())
    check(parsed.success, mismatch)
    return parsed.data
  }
}
type Client = ReturnType<typeof client>
async function account(api: Client, expected: string, opening = false) {
  const a = await api(
    'account',
    z.object({
      object: z.literal('account'),
      id: id('acct_'),
      charges_enabled: z.boolean(),
      payouts_enabled: z.boolean(),
    }),
  )
  check(a.id === expected && (!opening || (a.charges_enabled && a.payouts_enabled)), mismatch)
}
function checkSession(t: Term, u: z.infer<typeof session>) {
  check(
    (!t.session || t.session === u.id) &&
      u.client_reference_id === t.id &&
      u.amount_total === t.cents &&
      u.mode === (t.plan === 'pilot' ? 'payment' : 'subscription'),
    mismatch,
  )
}
async function openCheckout(api: Client, o: Organization, c: Commerce, t: Term, now: number) {
  const path = c.origin + '/commerce?mode=personal&org=' + encodeURIComponent(o.id)
  const u = t.session
    ? await api('checkout/sessions/' + t.session, session)
    : await api('checkout/sessions', session, {
        key: 'checkout-' + t.id,
        fields: {
          mode: t.plan === 'pilot' ? 'payment' : 'subscription',
          client_reference_id: t.id,
          success_url: path + '&return=success',
          cancel_url: path + '&return=cancel',
          'payment_method_types[0]': 'card',
          'line_items[0][price]': c.price,
          'line_items[0][quantity]': '1',
          expires_at: String(Math.floor(t.reserved! / 1000) + 23 * 3600),
        },
      })
  checkSession(t, u)
  check(u.status === 'open' && u.payment_status === 'unpaid' && u.url, mismatch)
  const url = new URL(u.url)
  check(
    url.origin === 'https://checkout.stripe.com' &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith('/c/pay/'),
    mismatch,
  )
  t.session = u.id
  t.checked = now
  delete t.failedAt
  logEvent(c, now, 'Hosted checkout opened')
  return url.href
}
function recordCharge(c: Commerce, t: Term, ch: z.infer<typeof charge>, now: number) {
  check(
    ch.amount === t.cents &&
      ch.amount_refunded <= t.cents &&
      ch.amount_refunded >= t.refunded &&
      (!t.charge || ch.id === t.charge) &&
      !c.terms.some((x) => x.id !== t.id && x.charge === ch.id),
    mismatch,
  )
  check(
    ch.created > 0 && ch.created * 1000 <= now && ch.created * 1000 >= t.created - 300000,
    mismatch,
  )
  t.charge = ch.id
  t.paid = ch.created * 1000
  t.refunded = ch.amount_refunded
  t.disputed = ch.disputed
  t.checked = now
  delete t.failedAt
  if (t.plan === 'pilot') t.until = t.paid + 30 * day
}
async function payment(api: Client, c: Commerce, t: Term, pi: string, now: number) {
  const p = await api(
    'payment_intents/' + pi + '?expand[]=latest_charge',
    z.object({
      id: id('pi_'),
      livemode: live,
      status: z.literal('succeeded'),
      amount_received: money,
      currency: usd,
      latest_charge: charge,
    }),
  )
  check(
    p.id === pi && p.latest_charge.payment_intent === pi && p.amount_received === t.cents,
    mismatch,
  )
  recordCharge(c, t, p.latest_charge, now)
}
async function cycle(
  api: Client,
  c: Commerce,
  t: Term,
  invoice: string,
  now: number,
  previous?: number,
) {
  const i = await api(
    'invoices/' + invoice,
    z.object({
      id: id('in_'),
      livemode: live,
      currency: usd,
      status: z.literal('paid'),
      amount_paid: money,
      parent: z.object({ subscription_details: z.object({ subscription: id('sub_') }) }),
      lines: z.object({
        has_more: z.literal(false),
        data: z
          .array(
            z.object({
              quantity: z.literal(1),
              period: z.object({ start: money, end: money }),
              pricing: z.object({ price_details: z.object({ price: id('price_') }) }),
            }),
          )
          .length(1),
      }),
    }),
  )
  const line = i.lines.data[0],
    period = line.period
  check(
    i.id === invoice &&
      i.parent.subscription_details.subscription === t.subscription &&
      i.amount_paid === t.cents &&
      line.pricing.price_details.price === c.price &&
      period.end > period.start &&
      period.start * 1000 <= now &&
      (previous !== undefined || period.start * 1000 >= (t.reserved ?? t.created) - 300000) &&
      (!previous || previous === period.start * 1000) &&
      !c.terms.some((x) => x.id !== t.id && x.remoteInvoice === invoice),
    mismatch,
  )
  const list = await api(
    'invoice_payments?invoice=' + invoice + '&status=paid',
    z.object({
      has_more: z.literal(false),
      data: z
        .array(
          z.object({
            livemode: live,
            amount_paid: money,
            currency: usd,
            invoice: id('in_'),
            status: z.literal('paid'),
            payment: z.object({ type: z.literal('payment_intent'), payment_intent: id('pi_') }),
          }),
        )
        .length(1),
    }),
  )
  const p = list.data[0]
  check(p.invoice === invoice && p.amount_paid === t.cents, mismatch)
  t.created = period.start * 1000
  await payment(api, c, t, p.payment.payment_intent, now)
  t.remoteInvoice = invoice
  t.until = period.end * 1000
}
function applyRefund(t: Term, r: z.infer<typeof refund>) {
  check(
    t.refund &&
      r.amount === t.cents &&
      r.charge === t.charge &&
      (!t.refund.id || t.refund.id === r.id),
    mismatch,
  )
  t.refund.id = r.id
  t.refund.state =
    r.status === 'succeeded'
      ? 'Confirmed'
      : ['failed', 'canceled'].includes(r.status)
        ? 'Failed'
        : 'Pending'
  t.refundPending = t.refund.state !== 'Confirmed'
  if (!t.refundPending) t.refunded = t.cents
}
async function reconcile(api: Client, c: Commerce, t: Term, now: number) {
  check(
    t.provider === 'live' &&
      t.cents === plans[t.plan].cents &&
      t.uses === plans[t.plan].uses &&
      !t.voided,
    mismatch,
  )
  let firstInvoice: string | undefined
  if (t.charge) {
    const ch = await api('charges/' + t.charge, charge)
    recordCharge(c, t, ch, now)
    if (t.refundPending && t.refund?.id) applyRefund(t, await api('refunds/' + t.refund.id, refund))
    else if (t.refundPending && t.refunded === t.cents && t.refund) {
      t.refund.state = 'Confirmed'
      t.refundPending = false
    }
  } else {
    check(t.session, 'Open a hosted checkout first.')
    const u = await api('checkout/sessions/' + t.session, session)
    checkSession(t, u)
    t.checked = now
    delete t.failedAt
    if (u.status === 'open') return
    if (u.status === 'expired') {
      check(u.payment_status === 'unpaid', mismatch)
      t.voided = now
      check(c.terms.length < 60, 'Review the checkout history.')
      c.terms.unshift({ ...createBill(t.plan, 'personal', now), provider: 'live' })
      return
    }
    check(u.payment_status === 'paid', mismatch)
    if (t.plan === 'pilot') {
      check(u.payment_intent, mismatch)
      await payment(api, c, t, u.payment_intent, now)
    } else {
      check(u.subscription, mismatch)
      t.subscription = u.subscription
      firstInvoice = u.invoice ?? undefined
    }
  }
  if (t.subscription && t.id === c.terms[0].id) {
    const sub = await api('subscriptions/' + t.subscription, subscription)
    check(sub.id === t.subscription && sub.items.data[0].price.id === c.price, mismatch)
    // A Checkout Session can omit its invoice. Always validate the paid invoice
    // and its subscription, price, period and charge before recording a term.
    if (!t.charge) await cycle(api, c, t, firstInvoice ?? sub.latest_invoice, now)
    t.stop = sub.cancel_at_period_end || sub.status === 'canceled'
    t.subscriptionState = sub.status
    if (sub.status === 'active' && sub.latest_invoice !== t.remoteInvoice) {
      check(c.terms.length < 60 && t.until, mismatch)
      const next: Term = {
        ...createBill('team', 'personal', now),
        provider: 'live',
        subscription: t.subscription,
        subscriptionState: sub.status,
        stop: t.stop,
      }
      await cycle(api, c, next, sub.latest_invoice, now, t.until)
      c.terms.unshift(next)
    }
  }
}
export async function verifyTerm(
  o: Organization,
  t: Term,
  env: RolloutSettings,
  now: number,
  request: typeof fetch,
  automatic: boolean,
) {
  const c = o.commerce!
  const copy = structuredClone(c)
  const item = copy.terms.find((v) => v.id === t.id)!
  const initial = paymentLabel(t, o, now)
  try {
    const api = client(env, request)
    await account(api, c.account)
    await reconcile(api, copy, item, now)
    const status = paymentLabel(item, o, now)
    copy.lastRun = { at: now, automatic, ok: true }
    if (!automatic || status !== initial || c.terms.length !== copy.terms.length)
      logEvent(
        copy,
        now,
        copy.terms.length !== c.terms.length ? 'New term prepared' : 'Stripe verified · ' + status,
      )
    o.commerce = copy
  } catch {
    if (!t.failedAt) logEvent(c, now, 'Payment check failed · access on hold')
    t.failedAt = now
    c.lastRun = { at: now, automatic, ok: false }
  }
}

export async function liveAction(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  a: CommercialAction,
  owner: string,
  env: RolloutSettings,
  now: number,
  request: typeof fetch,
  reserve: () => Promise<void>,
) {
  const services = serviceState(env, owner)
  const p = services.payments!
  check(
    o.rollout && o.beta && owner === env.WEBUME_RELEASE_OWNER,
    'The release operator has not configured this workspace.',
  )
  if (a.kind === 'checkSender') {
    check(!m && p.sender, 'Configure the sender and domain first.')
    const domain = env.RESEND_DOMAIN_ID!
    let ok = false
    try {
      const res = await request('https://api.resend.com/domains/' + domain, {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY },
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      })
      const info = z
        .object({ id: z.string(), name: z.string(), status: z.literal('verified') })
        .parse(await res.json())
      ok =
        res.ok &&
        info.id === domain &&
        info.name.toLowerCase() === env.WEBUME_MAIL_FROM!.split('@')[1].toLowerCase()
    } catch {
      ok = false
    }
    o.rollout.sender = { at: now, ok, source: p.sender }
    return
  }
  if (a.kind === 'authorize') {
    check(!m, 'Only the owner can authorize a plan.')
    authorize(s, o, 'personal', services, a, now, env.WEBUME_RELEASE_ORIGIN!)
    return
  }
  const c = o.commerce
  const t = c?.terms.find((b) => b.id === a.term && !b.voided)
  check(
    c &&
      t &&
      t.provider === 'live' &&
      c.account === p.account &&
      /^rk_live_[a-zA-Z0-9]+$/.test(env.STRIPE_COMMERCE_KEY ?? '') &&
      env.STRIPE_COMMERCE_KEY !== env.STRIPE_READ_KEY,
    'Live service unavailable.',
  )
  const buyer =
    m &&
    m.id === c.payer &&
    m.role === 'reader' &&
    m.betaAccepted &&
    m.joined &&
    !m.removed &&
    m.releasedAt
  check(!m || buyer, 'Only the assigned buyer or owner may continue.')
  if (a.kind === 'reconcile') {
    check(t.session || t.charge, 'There is no payment to check.')
    await verifyTerm(o, t, env, now, request, false)
    return
  }
  const api = client(env, request)
  if (a.kind === 'checkout') {
    check(
      buyer &&
        t === currentTerm(o) &&
        !t.paid &&
        a.cents === t.cents &&
        c.origin === env.WEBUME_RELEASE_ORIGIN &&
        c.price === (t.plan === 'pilot' ? env.WEBUME_PILOT_PRICE : env.WEBUME_TEAM_PRICE) &&
        prerequisites(s, o, 'personal', now, services).available,
      'Only the approved buyer may start this checkout after all checks pass.',
    )
    check(
      !t.reserved || !!t.session || now < t.reserved + 22 * 3600000,
      'Check the original session in Stripe before continuing.',
    )
    await account(api, c.account, true)
    if (!t.reserved) {
      t.reserved = now
      await reserve()
    }
    try {
      return await openCheckout(api, o, c, t, now)
    } catch {
      t.failedAt = now
      logEvent(c, now, 'Checkout unconfirmed · check Stripe before retrying')
    }
    return
  }
  if (a.kind === 'stopRenewal') {
    check(
      t === currentTerm(o) && t.paid && t.subscription && !t.stop,
      'Choose a renewing Team subscription.',
    )
    await account(api, c.account)
    const sub = await api('subscriptions/' + t.subscription, subscription, {
      key: 'stop-' + t.id,
      fields: { cancel_at_period_end: 'true' },
    })
    check(
      sub.id === t.subscription &&
        sub.cancel_at_period_end &&
        sub.items.data[0].price.id === c.price,
      mismatch,
    )
    t.stop = true
    logEvent(c, now, 'Renewal stopped at term end')
    return
  }
  check(
    a.kind === 'refund' && !m && p.refunds && t.charge && t.cents === a.cents,
    'Only the owner can refund this payment.',
  )
  check(
    canRefund(t, currentTerm(o)) ||
      !!(
        t.refund?.state === 'Requested' &&
        !t.refund.id &&
        now < t.refund.requested + 22 * 3600000
      ),
    'Already processed or awaiting review. Stop renewal before refunding a Team payment.',
  )
  await account(api, c.account)
  if (t.subscription) {
    const sub = await api('subscriptions/' + t.subscription, subscription)
    check(
      sub.id === t.subscription && (sub.cancel_at_period_end || sub.status === 'canceled'),
      'Stop renewal in Stripe first.',
    )
  }
  const ch = await api('charges/' + t.charge, charge)
  check(
    ch.id === t.charge && ch.amount === t.cents && !ch.disputed && !ch.amount_refunded,
    mismatch,
  )
  if (!t.refund) {
    t.refund = { requested: now, state: 'Requested' }
    t.refundPending = true
    logEvent(c, now, 'Full refund requested · matching on hold')
    await reserve()
  }
  try {
    const result = await api('refunds', refund, {
      key: 'refund-' + t.id,
      fields: { charge: t.charge, amount: String(t.cents) },
    })
    applyRefund(t, result)
    logEvent(c, now, 'Refund · ' + t.refund.state)
  } catch {
    logEvent(c, now, 'Refund unconfirmed · check Stripe before retrying')
  }
}

// Poll only previously recorded references. Never create a checkout, cancellation or refund from a scheduled read.
export async function reconcileCommerce(
  db: D1Database,
  env: RolloutSettings,
  now = Date.now(),
  request: typeof fetch = fetch,
) {
  const owner = env.WEBUME_RELEASE_OWNER
  if (!owner || !serviceState(env, owner).payments?.monitor) return 0
  const space = partition(owner, 'personal')
  const current = await load(db, space)
  const data = structuredClone(current.data)
  const due = data.organizations
    .flatMap((o) => {
      if (!o.commerce || o.commerce.account !== env.WEBUME_STRIPE_ACCOUNT) return []
      return o.commerce.terms.flatMap((t) => {
        if (
          t.provider !== 'live' ||
          t.voided ||
          (!t.session && !t.charge) ||
          (t.refunded === t.cents && !t.refundPending && (!t.subscription || t.stop))
        )
          return []
        const delay = t.failedAt
          ? 15 * 60000
          : !t.paid || t.refundPending
            ? 5 * 60000
            : t.until && t.until <= now && !t.subscription
              ? 12 * 3600000
              : 3 * 3600000
        const at = (t.failedAt ?? t.checked ?? 0) + delay
        return at <= now ? [{ o, id: t.id, at }] : []
      })
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, 3)
  if (!due.length) return 0
  for (const x of due)
    await verifyTerm(
      x.o,
      x.o.commerce!.terms.find((t) => t.id === x.id)!,
      env,
      now,
      request,
      true,
    )
  await commit(db, space, current.version, current.data, data, {
    type: 'billing',
    action: 'commercialReconciliation',
  })
  return due.length
}
