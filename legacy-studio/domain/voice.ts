// Talk.Elev8 room issuer adapted from 340a097. No CRM fields or sales fallback.
import { AccessToken, RoomAgentDispatch, RoomConfiguration, TrackSource } from 'livekit-server-sdk'
export const agent = 'webume-interviewer-v1'
export type Settings = {
  LIVEKIT_API_KEY?: string
  LIVEKIT_API_SECRET?: string
  LIVEKIT_URL?: string
  WEBUME_VOICE_ENABLED?: string
  WEBUME_ONE_CALL?: string
  WEBUME_ONE_CALL_UNTIL?: string
  WEBUME_ONE_CALL_ROOM?: string
}
export function mode(c: Settings) {
  if (
    c.WEBUME_VOICE_ENABLED !== 'true' ||
    !c.LIVEKIT_URL ||
    !/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(c.LIVEKIT_URL)
  )
    return 'offline'
  if (c.LIVEKIT_API_KEY && c.LIVEKIT_API_SECRET) return 'live'
  if (
    c.WEBUME_ONE_CALL &&
    c.WEBUME_ONE_CALL_ROOM?.startsWith('webume-interview-') &&
    Date.parse(c.WEBUME_ONE_CALL_UNTIL || '') > Date.now() + 10000
  )
    return 'trial'
  return 'offline'
}
const voiceQuota = (id: string) =>
  [JSON.stringify(['voice', id]), new Date().toISOString().slice(0, 10)] as const
export async function available(c: Settings, db: D1Database, userId?: string) {
  const kind = mode(c)
  if (kind === 'live' && userId) {
    const usage = await db
      .prepare('SELECT calls FROM usage WHERE space=? AND day=?')
      .bind(...voiceQuota(userId))
      .first<{ calls: number }>()
    if (usage && usage.calls >= 3) return 'offline'
  }
  if (
    kind === 'trial' &&
    (await db
      .prepare("SELECT calls FROM usage WHERE space=? AND day='trial'")
      .bind(c.WEBUME_ONE_CALL_ROOM!)
      .first())
  )
    return 'offline'
  return kind
}
export async function reserve(db: D1Database, c: Settings, id: string) {
  if (mode(c) === 'trial')
    return !!(await db
      .prepare("INSERT OR IGNORE INTO usage(space,day,calls) VALUES(?,'trial',1) RETURNING calls")
      .bind(c.WEBUME_ONE_CALL_ROOM!)
      .first())
  return !!(await db
    .prepare(
      'INSERT INTO usage(space,day,calls) VALUES(?,?,1) ON CONFLICT(space,day) DO UPDATE SET calls=calls+1 WHERE calls<3 RETURNING calls',
    )
    .bind(...voiceQuota(id))
    .first())
}
export async function issue(c: Settings) {
  const kind = mode(c)
  if (kind === 'offline') throw new Error('Unavailable')
  if (kind === 'trial')
    return { token: c.WEBUME_ONE_CALL, url: c.LIVEKIT_URL, roomName: c.WEBUME_ONE_CALL_ROOM }
  const roomName = 'webume-interview-' + crypto.randomUUID()
  const identity = 'guest-' + crypto.randomUUID()
  const at = new AccessToken(c.LIVEKIT_API_KEY, c.LIVEKIT_API_SECRET, { identity, ttl: 120 })
  at.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishSources: [TrackSource.MICROPHONE],
    canSubscribe: true,
    canPublishData: false,
    canUpdateOwnMetadata: false,
  })
  at.roomConfig = new RoomConfiguration({
    emptyTimeout: 45,
    departureTimeout: 10,
    maxParticipants: 2,
    agents: [
      new RoomAgentDispatch({
        agentName: agent,
        metadata: JSON.stringify({ purpose: 'career-interview', guest: identity }),
      }),
    ],
  })
  return { token: await at.toJwt(), roomName, url: c.LIVEKIT_URL }
}
