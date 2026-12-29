// Server-only provider adapters. Test checkout and read-only live checks use separate credentials.
import { z } from 'zod'
import { check } from './studio.ts'
import { access, type TestSettings, stripeAction } from './stripe-test.ts'
import { plans } from './billing.ts'
import { sweep } from './reconciliation.ts'
import {
  senderReady,
  pendingSeat,
  findSeat,
  mayAttempt,
  inviteText,
  type ServiceState,
} from './rollout.ts'
import type { Organization, Member } from './partners.ts'
import type { BetaAction } from './beta.ts'

export type RolloutSettings = TestSettings & {
  WEBUME_RELEASE_OWNER?: string
  STRIPE_COMMERCE_KEY?: string
  WEBUME_LIVE_CHECKOUT?: string
  WEBUME_LIVE_REFUNDS?: string
  WEBUME_LIVE_RECONCILE?: string
  WEBUME_LIVE_BUYERS?: string
  RESEND_DOMAIN_ID?: string
  WEBUME_RELEASE_ORIGIN?: string
  WEBUME_MAIL_ENABLED?: string
  WEBUME_MAIL_FROM?: string
  WEBUME_MAIL_RECIPIENTS?: string
  RESEND_API_KEY?: string
  STRIPE_READ_KEY?: string
  WEBUME_STRIPE_ACCOUNT?: string
  WEBUME_PILOT_PRICE?: string
  WEBUME_TEAM_PRICE?: string
}

export function serviceState(env: RolloutSettings, owner: string): ServiceState {
  const authorized = !!owner && env.WEBUME_RELEASE_OWNER === owner
  const account = env.WEBUME_STRIPE_ACCOUNT,
    pilot = env.WEBUME_PILOT_PRICE,
    team = env.WEBUME_TEAM_PRICE
  const price = /^price_[A-Za-z0-9]+$/
  const catalog =
    authorized &&
    /^rk_live_[A-Za-z0-9]+$/.test(env.STRIPE_READ_KEY ?? '') &&
    /^acct_[A-Za-z0-9]+$/.test(account ?? '') &&
    price.test(pilot ?? '') &&
    price.test(team ?? '') &&
    pilot !== team
  const recipients = authorized
    ? (env.WEBUME_MAIL_RECIPIENTS ?? '')
        .split(',')
        .map((x) => x.trim().toLowerCase())
        .filter((x) => z.string().email().safeParse(x).success)
    : []
  const mail =
    authorized &&
    env.WEBUME_MAIL_ENABLED === 'enabled' &&
    recipients.length > 0 &&
    /^https:\/\/[a-z0-9.-]+$/.test(env.WEBUME_RELEASE_ORIGIN ?? '') &&
    z.string().email().safeParse(env.WEBUME_MAIL_FROM).success &&
    /^re_[A-Za-z0-9_-]+$/.test(env.RESEND_API_KEY ?? '')
  const origin = env.WEBUME_RELEASE_ORIGIN
  const write =
    authorized &&
    /^rk_live_[A-Za-z0-9]+$/.test(env.STRIPE_COMMERCE_KEY ?? '') &&
    env.STRIPE_COMMERCE_KEY !== env.STRIPE_READ_KEY &&
    /^acct_[A-Za-z0-9]+$/.test(account ?? '')
  return {
    payments: {
      account: authorized ? account : undefined,
      checkout:
        write &&
        catalog &&
        /^https:\/\/[a-z0-9.-]+$/.test(origin ?? '') &&
        env.WEBUME_LIVE_CHECKOUT === 'enabled',
      buyers: authorized
        ? (env.WEBUME_LIVE_BUYERS ?? '')
            .split(',')
            .map((x) => x.trim().toLowerCase())
            .filter((x) => z.string().email().safeParse(x).success)
        : [],
      refunds: write && env.WEBUME_LIVE_REFUNDS === 'enabled',
      monitor: write && env.WEBUME_LIVE_RECONCILE === 'enabled',
      requireSender: !!env.RESEND_DOMAIN_ID,
      sender:
        authorized &&
        z.string().uuid().safeParse(env.RESEND_DOMAIN_ID).success &&
        !!env.RESEND_API_KEY &&
        z.string().email().safeParse(env.WEBUME_MAIL_FROM).success
          ? env.RESEND_DOMAIN_ID + '/' + env.WEBUME_MAIL_FROM
          : undefined,
    },
    mail,
    catalog,
    recipients,
    sandbox: access(env, owner).checkout,
    configuration: catalog ? [account, pilot, team].join('/') : '',
  }
}
const deliveryId = z.string().uuid()
const confirmation = z.object({ id: deliveryId })
const receipt = confirmation.extend({ to: z.array(z.string()).length(1), last_event: z.string() })
export async function emailAction(
  o: Organization,
  cmd: Extract<BetaAction, { type: 'sendInvite' | 'checkDelivery' }>,
  services: ServiceState,
  env: RolloutSettings,
  now: number,
  request: typeof fetch,
  reserve: () => Promise<void>,
) {
  const m = findSeat(o, cmd.member)
  check(
    services.mail && services.recipients.includes(m.email),
    'Email delivery is disabled for this recipient.',
  )
  const d = m.delivery
  const headers = { Authorization: 'Bearer ' + env.RESEND_API_KEY }
  const url = 'https://api.resend.com/emails'
  if (cmd.type === 'checkDelivery') {
    check(d && deliveryId.safeParse(d.remote).success, 'No email reference available.')
    try {
      const res = await request(url + '/' + d.remote, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers,
      })
      check(res.ok, 'Check unavailable.')
      const info = receipt.parse(await res.json())
      check(info.id === d.remote && info.to[0].toLowerCase() === m.email, 'Different email.')
      const event = info.last_event
      d.status = ['bounced', 'complained', 'suppressed', 'failed', 'canceled'].includes(event)
        ? 'Rejected'
        : ['delivered', 'opened', 'clicked'].includes(event)
          ? 'Delivered'
          : event === 'delivery_delayed'
            ? 'Delayed'
            : 'Accepted'
      delete d.failedCheck
    } catch {
      d.failedCheck = true
    }
    d.at = now
  } else {
    check(senderReady(o, services, now), 'Verify the sender domain in Payments first.')
    pendingSeat(o, m.id, now)
    check(
      mayAttempt(d, now),
      'Wait at least one minute. After three attempts or 23 hours, check the provider manually.',
    )
    const sender = env.WEBUME_MAIL_FROM!,
      origin = env.WEBUME_RELEASE_ORIGIN!
    check(
      !d || (d.sender === sender && d.origin === origin),
      'Delivery settings changed. Check the provider manually.',
    )
    const attempt: NonNullable<Member['delivery']> = {
      first: d?.first ?? now,
      attempts: (d?.attempts ?? 0) + 1,
      at: now,
      origin,
      sender,
      status: 'Sending',
    }
    m.delivery = attempt
    // Persist the attempt before issuing the external request. Concurrent sends lose the revision race.
    await reserve()
    try {
      const res = await request(url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'webume-invite-v1/' + o.id + '/' + m.id,
        },
        body: JSON.stringify({
          from: sender,
          to: [m.email],
          subject: 'Your private Webume invitation',
          text: inviteText(o, m, origin),
        }),
      })
      check(res.ok, 'Delivery not confirmed.')
      attempt.remote = confirmation.parse(await res.json()).id
      attempt.status = 'Accepted'
    } catch {
      attempt.status = 'Unconfirmed'
    }
  }
  const delivery = m.delivery!
  o.log.unshift({
    by: 'Owner',
    at: now,
    detail:
      'Invitation email · ' +
      m.role +
      ' · ' +
      (delivery.failedCheck ? 'Status check failed' : delivery.status),
  })
}

// No payment creation, transfer, customer or bank-data endpoints are exposed through this client.
export async function checkCatalog(
  o: Organization,
  services: ServiceState,
  env: RolloutSettings,
  now: number,
  request: typeof fetch,
) {
  check(
    o.rollout && !o.paused && services.catalog,
    'Live read-only payment checks are unavailable.',
  )
  check(
    !o.rollout.probe || now - o.rollout.probe.at >= 60000,
    'Wait one minute before checking prices again.',
  )
  const get = async (path: string) => {
    const res = await request('https://api.stripe.com/v1/' + path, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: 'Bearer ' + env.STRIPE_READ_KEY,
        'Stripe-Version': '2025-09-30.clover',
      },
    })
    check(res.ok, 'Verification unavailable.')
    return res.json()
  }
  const account = async () => {
    const a = z
      .object({
        id: z.string(),
        object: z.literal('account'),
        charges_enabled: z.literal(true),
        payouts_enabled: z.literal(true),
        details_submitted: z.literal(true),
      })
      .parse(await get('account'))
    return a.id === env.WEBUME_STRIPE_ACCOUNT
  }
  const price = async (id: string, monthly: boolean) => {
    const p = z
      .object({
        object: z.literal('price'),
        id: z.string(),
        active: z.literal(true),
        livemode: z.literal(true),
        currency: z.literal('usd'),
        billing_scheme: z.literal('per_unit'),
        unit_amount: z.number(),
        type: z.enum(['one_time', 'recurring']),
        recurring: z
          .object({
            interval: z.literal('month'),
            interval_count: z.literal(1),
            usage_type: z.literal('licensed'),
            trial_period_days: z.null().optional(),
          })
          .nullable(),
        custom_unit_amount: z.null().optional(),
        transform_quantity: z.null().optional(),
      })
      .parse(await get('prices/' + id))
    return (
      p.id === id &&
      p.unit_amount === plans[monthly ? 'team' : 'pilot'].cents &&
      (monthly
        ? p.type === 'recurring' && !!p.recurring
        : p.type === 'one_time' && p.recurring === null)
    )
  }
  const [ok, pilot, team] = await Promise.all(
    [account(), price(env.WEBUME_PILOT_PRICE!, false), price(env.WEBUME_TEAM_PRICE!, true)].map(
      (p) => p.catch(() => false),
    ),
  )
  o.rollout.probe = { at: now, account: ok, pilot, team, configuration: services.configuration }
  o.log.unshift({
    by: 'Owner',
    at: now,
    detail:
      ok && pilot && team
        ? 'Account and live prices verified'
        : 'Payment configuration needs review',
  })
}

export async function customerCheckout(
  o: Organization,
  m: Member | undefined,
  cmd: 'checkoutBeta' | 'syncBeta',
  env: RolloutSettings,
  owner: string,
  now: number,
  request: typeof fetch,
) {
  const r = o.rollout,
    b = o.billing?.bills.find((b) => !b.voided)
  check(
    !o.commerce &&
      r &&
      !r.intake &&
      m?.joined &&
      m.role === 'reader' &&
      m.betaAccepted &&
      m.releasedAt &&
      !m.removed &&
      m.id === r.payer &&
      !o.paused &&
      r.invoice === b?.id &&
      b.provider === 'stripe' &&
      b.cents === plans[b.plan].cents &&
      b.uses === plans[b.plan].uses &&
      !o.renewals?.some((p) => p.invoice === b.id),
    'Only the assigned reader can check this initial test invoice.',
  )
  if (cmd === 'checkoutBeta') {
    check(!b.failedAt && !b.disputed && !b.refunded, 'Resolve the payment check first.')
    return stripeAction(
      o,
      { type: 'checkout', id: b.id, confirm: true },
      env,
      owner,
      now,
      request,
      { beta: true },
    )
  }
  check(b.session && !b.paid, 'Use Revenue to review settled terms.')
  await sweep(o, owner, env, now, request, false, 1, b.id)
}
