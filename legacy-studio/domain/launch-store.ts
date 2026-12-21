import { changeLaunch, launchRequest, launchSnapshot, disconnected } from './launch.ts'
import { access, probeSandbox, type TestSettings } from './stripe-test.ts'
import { capacity, sandboxReader } from './reconciliation.ts'
import { load, commit, partition, Conflict, type Actor } from './store.ts'

export async function launch(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: TestSettings = {},
  now = Date.now(),
  request: typeof fetch = fetch,
) {
  const { mode, version, cmd } = launchRequest.parse(raw)
  const space = partition(actor.userId, mode)
  const current = await load(db, space)
  if (cmd && current.version !== version) throw new Conflict()
  const data = structuredClone(current.data)
  const provider = access(env, actor.userId)
  const settings =
    mode === 'sample' || !provider.checkout
      ? disconnected
      : {
          configured: true,
          scheduled: env.WEBUME_TEST_RECONCILE === 'enabled',
          ownerRoute: provider.connect,
          contributorRoute: env.WEBUME_TEST_CONNECT === 'enabled',
        }
  let next = current.version
  const batch = cmd
    ? await changeLaunch(
        data,
        mode,
        cmd,
        now,
        settings.configured ? sandboxReader(actor.userId, env, now, request) : undefined,
        settings.configured
          ? async () => {
              try {
                await probeSandbox(env, actor.userId, request)
                return true
              } catch {
                return false
              }
            }
          : undefined,
      )
    : undefined
  if (cmd && batch?.processed !== 0) {
    if (cmd.type !== 'automatic' || cmd.enabled) capacity(data)
    await commit(db, space, current.version, current.data, data, {
      type: 'billing',
      action: 'launch.' + cmd.type,
    })
    next++
  }
  return launchSnapshot(data, mode, next, now, settings, batch)
}
