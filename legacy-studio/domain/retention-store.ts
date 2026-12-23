import { commit, Conflict, load, partition, type Actor } from './store.ts'
import { retentionRequest, retentionSnapshot, updateRetention } from './retention.ts'

export async function retention(db: D1Database, actor: Actor, input: unknown, now = Date.now()) {
  const { mode, cmd, version } = retentionRequest.parse(input)
  const space = partition(actor.userId, mode)
  const current = await load(db, space)
  if (!cmd) return retentionSnapshot(current.data, mode, current.version, now)
  if (version !== current.version) throw new Conflict()
  const data = structuredClone(current.data)
  updateRetention(data, mode, cmd, now)
  await commit(db, space, current.version, current.data, data, {
    type: 'retention',
    action: cmd.type,
  })
  return retentionSnapshot(data, mode, current.version + 1, now)
}
