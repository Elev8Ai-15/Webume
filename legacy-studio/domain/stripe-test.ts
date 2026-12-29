import { payee, routed } from './contributions.ts'
import { ready, type RecipientCheck } from './operations.ts'
import { z } from 'zod'
import { check, Problem } from './studio.ts'
import {
  book,
  createBill,
  day,
  held,
  numberOf,
  plans,
  recordDistribution,
  royalty,
  type Distribution,
  type Bill,
  type BillingCommand,
} from './billing.ts'
import type { Organization } from './partners.ts'
export type TestSettings = {
  WEBUME_TEST_CONNECT?: string
  STRIPE_TEST_SECRET_KEY?: string
  STRIPE_TEST_OWNER_ID?: string
  WEBUME_TEST_RECONCILE?: string
  STRIPE_TEST_DESTINATION?: string
  WEBUME_BILLING_ORIGIN?: string
}
export function access(env: TestSettings, userId: string) {
  const checkout = !!(
    env.STRIPE_TEST_OWNER_ID === userId &&
    /^sk_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY ?? '') &&
    /^https:\/\/[a-z0-9.-]+$/.test(env.WEBUME_BILLING_ORIGIN ?? '')
  )
  return {
    checkout,
    connect: checkout && /^acct_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_DESTINATION ?? ''),
  }
}
const obj = z.object({ id: z.string(), livemode: z.literal(false) })
const money = z.number().int().nonnegative()
const sessionSchema = obj.extend({
  mode: z.string(),
  currency: z.literal('usd'),
  client_reference_id: z.string(),
  amount_total: money,
  status: z.string(),
  payment_status: z.string(),
  url: z.string().nullish(),
  payment_intent: z.string().nullish(),
  subscription: z.string().nullish(),
  invoice: z.string().nullish(),
})
const chargeSchema = obj.extend({
  amount: money,
  amount_refunded: money,
  currency: z.literal('usd'),
  paid: z.literal(true),
  captured: z.literal(true),
  disputed: z.boolean(),
  created: money,
})
const subSchema = obj.extend({
  cancel_at_period_end: z.boolean(),
  status: z.string(),
  latest_invoice: z.string(),
})
const invoiceSchema = obj.extend({
  status: z.literal('paid'),
  currency: z.literal('usd'),
  amount_paid: money,
  parent: z.object({ subscription_details: z.object({ subscription: z.string() }) }),
  lines: z.object({
    has_more: z.literal(false),
    data: z.array(z.object({ period: z.object({ start: money, end: money }) })).length(1),
  }),
})
const paymentsSchema = z.object({
  has_more: z.literal(false),
  data: z
    .array(
      obj.extend({
        amount_paid: money,
        currency: z.literal('usd'),
        invoice: z.string(),
        status: z.literal('paid'),
        payment: z.object({ type: z.literal('payment_intent'), payment_intent: z.string() }),
      }),
    )
    .length(1),
})
const transferSchema = obj.extend({
  amount: money,
  currency: z.literal('usd'),
  destination: z.string(),
  source_transaction: z.string(),
  transfer_group: z.string(),
  amount_reversed: z.literal(0),
  reversed: z.literal(false).optional(),
})
function safeId(s: string | undefined | null, prefix: string) {
  check(s && s.startsWith(prefix) && /^[a-zA-Z0-9_]+$/.test(s), 'Invalid Stripe test reference.')
  return s
}
export function stripeClient(env: TestSettings, request: typeof fetch) {
  return async <T>(
    path: string,
    schema: z.ZodType<T>,
    params?: Record<string, string>,
    idempotency?: string,
  ) => {
    const res = await request('https://api.stripe.com/v1/' + path, {
      method: params ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: 'Bearer ' + env.STRIPE_TEST_SECRET_KEY,
        'Stripe-Version': '2025-09-30.clover',
        ...(params
          ? {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Idempotency-Key': 'webume-v1-' + idempotency,
            }
          : {}),
      },
      body: params ? new URLSearchParams(params).toString() : undefined,
    })
    check(res.ok, 'Stripe did not confirm this test request. Refresh the payment before retrying.')
    const parsed = schema.safeParse(await res.json())
    check(
      parsed.success,
      'Stripe test data did not match the expected record. Check the sandbox before continuing.',
    )
    return parsed.data
  }
}

export async function probeSandbox(env: TestSettings, owner: string, request: typeof fetch) {
  check(access(env, owner).checkout, 'Sandbox unavailable.')
  await stripeClient(env, request)(
    'balance',
    z.object({ object: z.literal('balance'), livemode: z.literal(false) }),
  )
}

export async function inspectRecipient(
  env: TestSettings,
  userId: string,
  now: number,
  request: typeof fetch = fetch,
): Promise<RecipientCheck> {
  check(access(env, userId).connect, 'A test destination is required for this owner.')
  const destination = env.STRIPE_TEST_DESTINATION!
  const result = await stripeClient(env, request)(
    'accounts/' + safeId(destination, 'acct_'),
    z.object({
      id: z.string(),
      object: z.literal('account'),
      livemode: z.literal(false).optional(),
      details_submitted: z.boolean(),
      payouts_enabled: z.boolean(),
      capabilities: z.object({ transfers: z.string().optional() }),
      requirements: z.object({
        disabled_reason: z.string().nullable(),
        currently_due: z.array(z.string()),
        past_due: z.array(z.string()),
        pending_verification: z.array(z.string()),
      }),
    }),
  )
  check(result.id === destination, 'The destination account did not match.')
  const r = result.requirements
  return {
    at: now,
    details: result.details_submitted,
    transfers: result.capabilities.transfers === 'active',
    payouts: result.payouts_enabled,
    requirements:
      !r.disabled_reason &&
      !r.currently_due.length &&
      !r.past_due.length &&
      !r.pending_verification.length,
  }
}
// A read after distribution must still match its original charge, author and comparison.
// Never repair a missing or reversed transfer by issuing another transfer.
export async function inspectTransfer(
  o: Organization,
  d: Distribution,
  env: TestSettings,
  userId: string,
  request: typeof fetch,
) {
  const run = o.runs.find((r) => r.id === d.run)
  const b = o.billing?.bills.find((bill) => bill.id === d.bill)
  const by = payee(o, d.run)
  const destination = by ? by.destination : env.STRIPE_TEST_DESTINATION
  check(
    access(env, userId).checkout &&
      run?.score?.accept &&
      run.bill === d.bill &&
      b?.provider === 'stripe' &&
      b.paid &&
      b.charge &&
      d.cents === royalty &&
      destination &&
      (!by ||
        (env.WEBUME_TEST_CONNECT === 'enabled' && destination !== env.STRIPE_TEST_DESTINATION)),
    'Cannot check this test distribution.',
  )
  const t = await stripeClient(env, request)('transfers/' + safeId(d.ref, 'tr_'), transferSchema)
  check(
    t.id === d.ref &&
      t.amount === d.cents &&
      t.destination === destination &&
      t.source_transaction === b.charge &&
      t.transfer_group === 'WU_' + run.id,
    'Transfer needs review.',
  )
}
export async function stripeAction(
  o: Organization,
  a: BillingCommand,
  env: TestSettings,
  userId: string,
  now: number,
  request: typeof fetch = fetch,
  buyerRequest?: string | { renewal: true } | { beta: true },
) {
  const enabled = access(env, userId)
  check(!o.rollout?.intake, 'Use the Payment desk for this request.')
  check(enabled.checkout && 'id' in a, 'Stripe test checkout is not connected for this owner.')
  const api = stripeClient(env, request)
  const bills = o.billing?.bills ?? []
  const run = o.runs.find((r) => r.id === a.id)
  const b = bills.find((v) => v.id === (a.type === 'distribute' ? run?.bill : a.id))
  check(b && b.provider === 'stripe' && !b.voided, 'Choose a valid Stripe test invoice.')
  const url =
    env.WEBUME_BILLING_ORIGIN +
    (typeof buyerRequest === 'object'
      ? ('beta' in buyerRequest ? '/beta?mode=personal&org=' : '/renewals?mode=personal&org=') +
        encodeURIComponent(o.id)
      : buyerRequest
        ? '/plans?request=' + encodeURIComponent(buyerRequest)
        : '/revenue?mode=personal&org=' + encodeURIComponent(o.id))
  const mode = b.plan === 'team' ? 'subscription' : 'payment'
  function verifySession(s: z.infer<typeof sessionSchema>, bill: Bill) {
    check(
      s.id.startsWith('cs_test_') &&
        (!bill.session || s.id === bill.session) &&
        !bills.some((other) => other !== bill && other.session === s.id) &&
        s.client_reference_id === bill.id &&
        s.mode === mode &&
        s.amount_total === bill.cents,
      'Stripe session does not match this invoice.',
    )
  }
  async function settle(bill: Bill, pi: string, through?: number) {
    const p = await api(
      'payment_intents/' + safeId(pi, 'pi_') + '?expand[]=latest_charge',
      obj.extend({
        status: z.literal('succeeded'),
        amount_received: money,
        currency: z.literal('usd'),
        latest_charge: chargeSchema,
      }),
    )
    check(p.id === pi && p.amount_received === bill.cents, 'Payment amount mismatch.')
    const charge = p.latest_charge
    check(
      charge.amount === bill.cents &&
        (!bill.charge || bill.charge === charge.id) &&
        charge.amount_refunded <= bill.cents &&
        !bills.some((v) => v !== bill && v.charge === charge.id),
      'Unrecognized or duplicate charge.',
    )
    bill.charge = safeId(charge.id, 'ch_')
    bill.paid = charge.created * 1000
    bill.until = through ?? bill.paid + 30 * day
    bill.refunded = charge.amount_refunded
    bill.disputed = charge.disputed
    bill.checked = now
    delete bill.failedAt
  }
  async function reconcile(bill: Bill) {
    const charge = await api('charges/' + safeId(bill.charge, 'ch_'), chargeSchema)
    check(
      charge.id === bill.charge &&
        charge.amount === bill.cents &&
        charge.amount_refunded <= bill.cents,
      'Charge does not match.',
    )
    bill.refunded = charge.amount_refunded
    bill.disputed = charge.disputed
    bill.checked = now
    delete bill.failedAt
  }
  async function cycle(bill: Bill, invoiceId: string, previousEnd?: number) {
    const inv = await api('invoices/' + safeId(invoiceId, 'in_'), invoiceSchema)
    const period = inv.lines.data[0].period
    check(
      inv.id === invoiceId &&
        inv.parent.subscription_details.subscription === bill.subscription &&
        inv.amount_paid === bill.cents &&
        period.end > period.start &&
        (!previousEnd || previousEnd === period.start * 1000),
      'Review missing or mismatched subscription periods in the Stripe sandbox.',
    )
    const payments = await api(
      'invoice_payments?invoice=' + invoiceId + '&status=paid',
      paymentsSchema,
    )
    const pay = payments.data[0]
    check(
      pay.invoice === inv.id && pay.amount_paid === bill.cents,
      'Check the Stripe invoice payment.',
    )
    await settle(bill, pay.payment.payment_intent, period.end * 1000)
    bill.remoteInvoice = invoiceId
  }
  if (a.type === 'checkout') {
    check(!o.paused && !b.paid, 'Only an open invoice can go to Checkout.')
    check(
      !o.renewals?.some((p) => p.invoice === b.id) ||
        (typeof buyerRequest === 'object' && 'renewal' in buyerRequest),
      'The assigned customer must complete this renewal.',
    )
    const price = 'line_items[0][price_data]'
    const session = b.session
      ? await api('checkout/sessions/' + safeId(b.session, 'cs_test_'), sessionSchema)
      : await api(
          'checkout/sessions',
          sessionSchema,
          {
            mode,
            success_url: url + '&return=success',
            cancel_url: url + '&return=cancel',
            client_reference_id: b.id,
            'payment_method_types[0]': 'card',
            'line_items[0][quantity]': '1',
            [price + '[currency]']: 'usd',
            [price + '[unit_amount]']: String(b.cents),
            [price + '[product_data][name]']: 'Webume ' + plans[b.plan].label + ' · test',
            ...(b.plan === 'team' ? { [price + '[recurring][interval]']: 'month' } : {}),
          },
          'checkout-' + b.id,
        )
    verifySession(session, b)
    check(
      session.status === 'open' &&
        session.url &&
        new URL(session.url).origin === 'https://checkout.stripe.com' &&
        !new URL(session.url).username &&
        !new URL(session.url).password,
      'Checkout is closed. Refresh the Stripe status.',
    )
    b.session = session.id
    book(o, now, 'Opened test checkout · ' + numberOf(b))
    return session.url
  }
  if (a.type === 'sync') {
    delete b.failedAt
    if (b.paid) await reconcile(b)
    else {
      const s = await api('checkout/sessions/' + safeId(b.session, 'cs_test_'), sessionSchema)
      verifySession(s, b)
      if (s.status === 'expired') {
        b.voided = now
        book(o, now, 'Expired checkout · ' + numberOf(b))
        return
      }
      if (s.status === 'open') {
        b.checked = now
        return
      }
      check(
        s.status === 'complete' && s.payment_status === 'paid',
        'Payment has not cleared in the Stripe sandbox.',
      )
      if (b.plan === 'pilot') await settle(b, safeId(s.payment_intent, 'pi_'))
      else {
        b.subscription = safeId(s.subscription, 'sub_')
        await cycle(b, safeId(s.invoice, 'in_'))
      }
    }
    if (b.subscription && b === bills.find((v) => !v.voided)) {
      const sub = await api('subscriptions/' + safeId(b.subscription, 'sub_'), subSchema)
      check(sub.id === b.subscription, 'Different subscription returned.')
      b.subscriptionState = sub.status
      const stopped =
        sub.cancel_at_period_end || ['canceled', 'incomplete_expired'].includes(sub.status)
      // A remote edit may have completed before the local write was interrupted.
      if (!!b.stop !== stopped) b.renewalEdits = (b.renewalEdits ?? 0) + 1
      b.stop = stopped
      if (sub.latest_invoice !== b.remoteInvoice && sub.status === 'active') {
        check(
          !bills.some((v) => v.remoteInvoice === sub.latest_invoice) && bills.length < 60,
          'Subscription cycle unavailable.',
        )
        const next = createBill('team', 'personal', now)
        next.subscription = b.subscription
        next.stop = b.stop
        next.subscriptionState = sub.status
        await cycle(next, sub.latest_invoice, b.until)
        bills.unshift(next)
        book(o, now, 'Confirmed test renewal · ' + numberOf(next))
      }
    }
    book(o, now, 'Checked Stripe test payment · ' + numberOf(b))
    return
  }
  if (a.type === 'stop' || a.type === 'resume') {
    const stop = a.type === 'stop'
    check(
      b.subscription && b.paid && !!b.stop !== stop && b === bills.find((v) => !v.voided),
      'No recurring plan to update.',
    )
    if (!stop) {
      check(!o.paused && !held(b) && b.until && b.until > now, 'This subscription cannot resume.')
      const live = await api('subscriptions/' + safeId(b.subscription, 'sub_'), subSchema)
      check(
        live.id === b.subscription &&
          live.status === 'active' &&
          live.latest_invoice === b.remoteInvoice &&
          live.cancel_at_period_end,
        'Refresh the subscription before resuming.',
      )
    }
    const sub = await api(
      'subscriptions/' + safeId(b.subscription, 'sub_'),
      subSchema,
      { cancel_at_period_end: String(stop) },
      (stop ? 'stop-' : 'resume-') + b.id + '-' + (b.renewalEdits ?? 0),
    )
    check(
      sub.id === b.subscription &&
        sub.cancel_at_period_end === stop &&
        (stop || sub.status === 'active'),
      'The renewal change was not confirmed.',
    )
    b.stop = stop
    b.subscriptionState = sub.status
    b.renewalEdits = (b.renewalEdits ?? 0) + 1
    book(o, now, (stop ? 'Stopped' : 'Resumed') + ' Stripe test renewal · ' + numberOf(b))
    return
  }
  if (a.type === 'distribute') {
    const by = payee(o, a.id)
    const destination = by ? by.destination : env.STRIPE_TEST_DESTINATION
    check(
      (by
        ? env.WEBUME_TEST_CONNECT === 'enabled' &&
          destination !== env.STRIPE_TEST_DESTINATION &&
          routed(by, false)
        : enabled.connect) &&
        destination &&
        /^acct_[a-zA-Z0-9]+$/.test(destination) &&
        !o.paused &&
        b.paid &&
        !held(b) &&
        run?.score?.accept &&
        !o.billing?.distributions.some((v) => v.run === a.id),
      'Test transfer is not available.',
    )
    await reconcile(b)
    if (held(b)) {
      book(o, now, 'Test transfer held · ' + numberOf(b))
      return
    }
    const group = 'WU_' + a.id
    const lookup = await api(
      'transfers?transfer_group=' + group,
      z.object({ has_more: z.literal(false), data: z.array(transferSchema).max(1) }),
    )
    if (!lookup.data[0]) {
      const result = await inspectRecipient(
        { ...env, STRIPE_TEST_DESTINATION: destination },
        userId,
        now,
        request,
      )
      if (by) by.verification = result
      else o.billing!.recipient = result
      if (!ready(result)) {
        book(o, now, 'Test destination needs review · ' + numberOf(b))
        return
      }
    }
    const t =
      lookup.data[0] ??
      (await api(
        'transfers',
        transferSchema,
        {
          amount: String(royalty),
          currency: 'usd',
          destination,
          source_transaction: b.charge!,
          transfer_group: group,
        },
        'transfer-' + a.id,
      ))
    check(
      t.amount === royalty &&
        t.destination === destination &&
        t.source_transaction === b.charge &&
        t.transfer_group === group,
      'Test transfer needs reconciliation.',
    )
    recordDistribution(o, a.id, safeId(t.id, 'tr_'), now)
    return
  }
  throw new Problem('Unsupported Stripe test action.')
}
