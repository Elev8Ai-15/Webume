import { ledgerIssues } from './operations.ts'
import { sweep } from './reconciliation.ts'
import { load, commit, Conflict, partition, type Actor } from './store.ts'
import { billingRequest, portfolio, royalty } from './billing.ts'
import { prepare, offlineAction } from './revenue.ts'
import { stripeAction, access, inspectRecipient, type TestSettings } from './stripe-test.ts'
import { check } from './studio.ts'

export async function revenue(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: TestSettings = {},
  now = Date.now(),
  request: typeof fetch = fetch,
) {
  const { mode, version, orgId, cmd } = billingRequest.parse(raw)
  const space = partition(actor.userId, mode)
  const current = await load(db, space)
  if (cmd && version !== current.version) throw new Conflict()
  const data = structuredClone(current.data)
  const o = prepare(data, mode, orgId, cmd, now, actor)
  let checkout: string | undefined
  if (cmd) {
    check(o, 'Choose an organization first.')
    if (cmd.type === 'distribute') {
      check(
        !ledgerIssues(data, o, royalty).length,
        'Resolve the ledger differences before distributing.',
      )
      const run = o.runs.find((r) => r.id === cmd.id)
      check(
        run &&
          o.billing?.bills.some(
            (b) => b.id === run.bill && b.provider === (mode === 'personal' ? 'stripe' : 'sample'),
          ),
        'Unknown distribution.',
      )
    }
    if (cmd.type === 'automatic' && cmd.enabled && mode === 'personal')
      check(access(env, actor.userId).checkout, 'Connect the Stripe sandbox first.')
    const remote =
      mode === 'personal' && ['checkout', 'sync', 'stop', 'resume', 'distribute'].includes(cmd.type)
    if (mode === 'personal' && cmd.type === 'reconcile') {
      await sweep(o, actor.userId, env, now, request, cmd.dueOnly)
    } else if (mode === 'personal' && cmd.type === 'recipient') {
      const account = (o.billing ??= { bills: [], distributions: [] })
      account.recipient = await inspectRecipient(env, actor.userId, now, request)
    } else if (remote) {
      check(
        JSON.stringify(data).length < 596000 && o.log.length < 798,
        'Export your workspace before continuing.',
      )
      checkout = await stripeAction(o, cmd, env, actor.userId, now, request)
    } else offlineAction(o, cmd, mode, now)
    check(
      JSON.stringify(data).length < 600000 && o.log.length <= 800,
      'Pilot storage limit reached.',
    )
    await commit(
      db,
      space,
      current.version,
      current.data,
      data,
      cmd.type === 'onboard'
        ? { type: 'partners', action: 'invite', org: o }
        : {
            type: 'billing',
            action: cmd.type,
          },
    )
  }
  return {
    version: current.version + (cmd ? 1 : 0),
    reports: portfolio(data, now),
    selected: o?.id,
    checkout,
    contributorTransfers:
      mode === 'personal' &&
      env.WEBUME_TEST_CONNECT === 'enabled' &&
      access(env, actor.userId).checkout,
    provider: mode === 'sample' ? { checkout: false, connect: false } : access(env, actor.userId),
  }
}
export type Statement = Awaited<ReturnType<typeof revenue>>
