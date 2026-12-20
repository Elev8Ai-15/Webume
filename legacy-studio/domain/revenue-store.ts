import { load, commit, Conflict, partition, type Actor } from './store.ts'
import { billingRequest, portfolio } from './billing.ts'
import { prepare, offlineAction } from './revenue.ts'
import { stripeAction, access, type TestSettings } from './stripe-test.ts'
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
  const o = prepare(data, mode, orgId, cmd, now)
  let checkout: string | undefined
  if (cmd) {
    check(o, 'Choose an organization first.')
    const remote =
      mode === 'personal' && ['checkout', 'sync', 'stop', 'distribute'].includes(cmd.type)
    if (remote) {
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
    await commit(db, space, current.version, current.data, data, {
      type: 'billing',
      action: cmd.type,
    })
  }
  return {
    version: current.version + (cmd ? 1 : 0),
    reports: portfolio(data, now),
    selected: o?.id,
    checkout,
    provider: mode === 'sample' ? { checkout: false, connect: false } : access(env, actor.userId),
  }
}
export type Statement = Awaited<ReturnType<typeof revenue>>
