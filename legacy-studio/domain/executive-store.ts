import { commit, Conflict, load, partition, type Actor } from './store.ts'
import { executiveRequest, executiveSnapshot } from './executive.ts'
import { walkthrough } from './executive-demo.ts'
export async function executive(db: D1Database, actor: Actor, input: unknown, at = Date.now()) {
  const { mode, version, cmd } = executiveRequest.parse(input)
  const space = partition(actor.userId, mode)
  const current = await load(db, space)
  if (!cmd) return executiveSnapshot(current.data, mode, current.version, at)
  if (version !== current.version) throw new Conflict()
  const data = structuredClone(current.data)
  await walkthrough(data, mode, at)
  const result = executiveSnapshot(data, mode, current.version + 1, at)
  await commit(db, space, current.version, current.data, data, {
    type: 'executive',
    action: cmd.type,
  })
  return result
}
