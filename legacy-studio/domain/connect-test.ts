import { z } from 'zod'
import { access, inspectRecipient, stripeClient, type TestSettings } from './stripe-test.ts'
import { check } from './studio.ts'
import { requireContributor, type Action } from './access.ts'
import type { Organization } from './partners.ts'
import type { Actor } from './store.ts'

// This sandbox is isolated from the royalty transfer destination. No identity documents or
// bank details travel through Webume. Only the applicant can request their hosted URL.
export async function connectTest(
  o: Organization,
  owner: string,
  visitor: Actor | undefined,
  cmd: Action,
  env: TestSettings,
  now: number,
  request: typeof fetch,
) {
  check(!o.paused && access(env, owner).checkout, 'The Stripe sandbox is unavailable.')
  const api = stripeClient(env, request)
  if (cmd.type === 'probe') {
    check(!visitor, 'Only the organization owner can test the connection.')
    await api('balance', z.object({ object: z.literal('balance'), livemode: z.literal(false) }))
    const e = (o.enrollment ??= { applications: [] })
    e.probe = now
    o.log.unshift({ at: now, by: 'Owner', detail: 'Verified Stripe test connection' })
    return
  }
  check(
    visitor && env.WEBUME_TEST_CONNECT === 'enabled',
    'Contributor test onboarding is unavailable.',
  )
  const a = requireContributor(o, visitor)
  if (cmd.type === 'connect') {
    check(!a.destination, 'A test account is already linked.')
    const result = await api(
      'accounts',
      z.object({
        object: z.literal('account'),
        id: z.string().regex(/^acct_[a-zA-Z0-9]+$/),
        type: z.literal('express'),
        livemode: z.literal(false).optional(),
        country: z.literal('US'),
      }),
      { country: 'US', type: 'express', 'capabilities[transfers][requested]': 'true' },
      'enroll-' + a.id,
    )
    a.destination = result.id
    o.log.unshift({ at: now, by: a.email, detail: 'Created a contributor test account' })
    return
  }
  check(a.destination && /^acct_[a-zA-Z0-9]+$/.test(a.destination), 'Create a test account first.')
  if (cmd.type === 'verify') {
    a.verification = await inspectRecipient(
      { ...env, STRIPE_TEST_DESTINATION: a.destination },
      owner,
      now,
      request,
    )
    o.log.unshift({ at: now, by: a.email, detail: 'Checked contributor test requirements' })
    return
  }
  check(cmd.type === 'link', 'Unsupported action.')
  const back = env.WEBUME_BILLING_ORIGIN + '/access?entry=' + a.id
  const result = await api(
    'account_links',
    z.object({
      object: z.literal('account_link'),
      url: z.string().url(),
      expires_at: z.number().int(),
    }),
    {
      account: a.destination,
      type: 'account_onboarding',
      return_url: back + '&flow=return',
      refresh_url: back + '&flow=refresh',
    },
    'link-' + crypto.randomUUID(),
  )
  const url = new URL(result.url)
  check(
    url.origin === 'https://connect.stripe.com' &&
      !url.username &&
      !url.password &&
      result.expires_at * 1000 > now,
    'Unexpected or expired Stripe link.',
  )
  return url.href
}
