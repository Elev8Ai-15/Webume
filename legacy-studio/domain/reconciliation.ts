import { checks } from './operations.ts'
import { access, stripeAction, type TestSettings } from './stripe-test.ts'
import { load, commit, partition } from './store.ts'
import { check, type Studio } from './studio.ts'
import type { Organization } from './partners.ts'

// Each provider lookup is a read. Apply a complete, validated result or keep
// the last good term and suspend its use. Never book an invoice twice.
export async function sweep(
  o: Organization,
  owner: string,
  env: TestSettings,
  now: number,
  request: typeof fetch,
  dueOnly: boolean,
  limit = 3,
) {
  check(access(env, owner).checkout, 'Stripe test mode is not configured for this owner.')
  const account = o.billing
  check(account && (!dueOnly || account.automatic), 'Enable automatic checks first.')
  const list = checks(o, now, !dueOnly).slice(0, limit)
  check(list.length, 'No invoices need checking.')
  const scan = { at: now, verified: 0, failed: 0 }
  for (const b of list) {
    const copy = structuredClone(o)
    const prior = copy.log.length
    try {
      await stripeAction(copy, { type: 'sync', id: b.id }, env, owner, now, request)
      // Routine checks update a bounded record rather than filling the activity log.
      const events = copy.log
        .slice(0, copy.log.length - prior)
        .filter((e) => !e.detail.startsWith('Checked Stripe'))
      o.log.unshift(...events)
      account.bills = copy.billing!.bills
      scan.verified++
    } catch {
      const failed = account.bills.find((x) => x.id === b.id)!
      failed.failedAt = now
      scan.failed++
    }
  }
  account.scan = scan
  return list.length
}
export function capacity(data: Studio) {
  check(
    JSON.stringify(data).length < 600000 &&
      data.organizations.every((o) => o.log.length <= 800 || !o.billing?.automatic),
    'Pilot storage limit reached.',
  )
}

// Optional scheduled entry point for a Worker with a configured cron trigger.
// No public route, visitor impersonation, provider writes or access to sample data.
export async function scheduledChecks(
  db: D1Database,
  env: TestSettings,
  now = Date.now(),
  request: typeof fetch = fetch,
) {
  const owner = env.STRIPE_TEST_OWNER_ID
  if (env.WEBUME_TEST_RECONCILE !== 'enabled' || !owner || !access(env, owner).checkout) return 0
  const space = partition(owner, 'personal')
  const current = await load(db, space)
  const data = structuredClone(current.data)
  const due = data.organizations
    .filter((o) => o.billing?.automatic && checks(o, now).length)
    .sort((a, b) => (a.billing!.scan?.at ?? 0) - (b.billing!.scan?.at ?? 0))
  let processed = 0
  for (const o of due) {
    if (processed === 3) break
    processed += await sweep(o, owner, env, now, request, true, 3 - processed)
  }
  if (processed) {
    capacity(data)
    await commit(db, space, current.version, current.data, data, {
      type: 'billing',
      action: 'scheduledChecks',
    })
  }
  return processed
}
