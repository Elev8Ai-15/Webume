import { z } from 'zod'
import { skillMap } from './career-guide.ts'
import { approvedCopy, parseTarget, routeName } from './profile-links.ts'
import { careerSource } from './stories.ts'
import { Conflict, load, partition, type Actor } from './store.ts'
import { totals, utcDay, type Activity, type LinkReport } from './activity.ts'

const identity = { path: routeName, epoch: z.string().uuid() }
const visit = z.string().uuid()
export const activityRequest = z.discriminatedUnion('action', [
  z.object({ ...identity, action: z.literal('begin'), visit, consent: z.literal(true) }).strict(),
  z
    .object({
      ...identity,
      action: z.literal('explore'),
      visit,
      kind: z.enum(['role', 'skill']),
      index: z.number().int().nonnegative().max(9999),
    })
    .strict(),
  z.object({ ...identity, action: z.literal('erase'), confirm: z.literal(true) }).strict(),
])
type Input = z.infer<typeof activityRequest>
type Grant = {
  space: string
  target: string
  profile_path: string
  activity: string
  expires: number
  recipient: string
}
export function emptyActivity() {
  return JSON.stringify({ epoch: crypto.randomUUID(), visits: [] })
}

// Compare the prior JSON in the same statement that enforces recipient, lifetime and
// continued consent. Erasure rotates the epoch and a disabled or revoked link cannot be revived.
export async function recordActivity(db: D1Database, actor: Actor, input: Input) {
  const email = actor.email.toLowerCase()
  const privateSpace = partition(actor.userId, 'personal')
  for (let attempt = 0; attempt < 4; attempt++) {
    const g = await db
      .prepare(
        "SELECT space,target,activity FROM invites WHERE profile_path=? AND recipient=? AND space<>? AND target GLOB 'career:*' AND expires>? AND activity IS NOT NULL",
      )
      .bind(input.path, email, privateSpace, Date.now())
      .first<Grant>()
    if (!g || JSON.parse(g.space)[1] !== 'personal') return false
    const state: Activity = JSON.parse(g.activity)
    if (state.epoch !== input.epoch) return false
    if (input.action !== 'erase') {
      const current = state.visits.find((v) => v.id === input.visit)
      if (input.action === 'begin') {
        if (current) return true
        if (state.visits.length >= 100) return false
        state.visits.push({ id: input.visit, day: utcDay(Date.now()), role: [], skill: [] })
      } else {
        if (!current) return false
        const selection = parseTarget(g.target)
        if (!selection) return false
        const { data } = await load(db, g.space)
        const copy = approvedCopy(careerSource(data), selection)
        if (!copy) return false
        const visible =
          input.kind === 'role'
            ? copy.chapters[input.index]
            : skillMap(copy)[input.index]?.roles.length
        if (!visible) return false
        const indices = current[input.kind]
        if (indices.includes(input.index)) return true
        if (indices.length >= 100) return false
        indices.push(input.index)
      }
    }
    const next = input.action === 'erase' ? emptyActivity() : JSON.stringify(state)
    const result = await db
      .prepare(
        'UPDATE invites SET activity=? WHERE profile_path=? AND space=? AND recipient=? AND target=? AND activity=? AND expires>?',
      )
      .bind(next, input.path, g.space, email, g.target, g.activity, Date.now())
      .run()
    if (result.meta.changes === 1) return true
  }
  return false
}

export async function insights(db: D1Database, actor: Actor): Promise<LinkReport[]> {
  const space = partition(actor.userId, 'personal')
  const { data, version } = await load(db, space)
  const now = Date.now()
  // Clearing expired activity is independent of workspace revisions.
  const [, rows, revision] = await db.batch<Grant & { version: number }>([
    db
      .prepare(
        'UPDATE invites SET activity=NULL WHERE space=? AND expires<=? AND activity IS NOT NULL',
      )
      .bind(space, now),
    db
      .prepare(
        "SELECT profile_path,recipient,target,expires,activity FROM invites WHERE space=? AND target GLOB 'career:*' AND expires>? AND activity IS NOT NULL ORDER BY rowid DESC",
      )
      .bind(space, now),
    db
      .prepare('SELECT version FROM revisions WHERE space=? ORDER BY version DESC LIMIT 1')
      .bind(space),
  ])
  if (!rows.results.length) return []
  // Never relabel a position using an unreviewed profile revision.
  if (revision.results[0]?.version !== version) throw new Conflict()
  const source = careerSource(data)
  return rows.results.flatMap((g) => {
    const s = parseTarget(g.target)
    const copy = s && approvedCopy(source, s)
    if (!copy || !g.profile_path || g.expires <= Date.now()) return []
    const state: Activity = JSON.parse(g.activity)
    return [
      {
        path: g.profile_path,
        recipient: g.recipient,
        expires: g.expires,
        ...totals(copy, state.visits),
      },
    ]
  })
}
