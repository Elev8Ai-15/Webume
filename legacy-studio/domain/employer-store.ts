import { z } from 'zod'
import { careerSource } from './stories.ts'
import {
  approvedCopy,
  parseTarget,
  prefix,
  selection,
  type Desk,
  type Shared,
} from './profile-links.ts'
import { load, partition, commit, Conflict, type Actor } from './store.ts'
import { check } from './studio.ts'

const token = z.string().uuid()
export const employerRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('desk'), mode: z.enum(['sample', 'personal']) }).strict(),
  z
    .object({
      action: z.literal('issue'),
      version: z.number().int().nonnegative(),
      recipient: z.string().trim().toLowerCase().email().max(200),
      days: z.union([z.literal(7), z.literal(14), z.literal(30)]),
      selection,
      consent: z.literal(true),
    })
    .strict(),
  z.object({ action: z.literal('revoke'), token }).strict(),
  z.object({ action: z.literal('open'), token }).strict(),
  z.object({ action: z.literal('check'), token }).strict(),
])
type Request = z.infer<typeof employerRequest>
type Permit = { token: string; space: string; recipient: string; expires: number; target: string }
const key = (id: string) => 'career-' + id
async function active(db: D1Database, space: string) {
  const rows = await db
    .prepare(
      "SELECT token,recipient,expires,target FROM invites WHERE space=? AND target GLOB 'career:*' AND expires>? ORDER BY rowid DESC",
    )
    .bind(space, Date.now())
    .all<Permit>()
  return rows.results.map((g) => {
    const choice = parseTarget(g.target)
    return {
      token: g.token.slice(key('').length),
      recipient: g.recipient,
      expires: g.expires,
      roles: choice?.roles.length ?? 0,
      concierge: choice?.concierge,
    }
  })
}
export async function manage(
  db: D1Database,
  actor: Actor,
  r: Exclude<Request, { action: 'open' | 'check' }>,
): Promise<Desk> {
  const sample = r.action === 'desk' && r.mode === 'sample'
  const space = partition(actor.userId, sample ? 'sample' : 'personal')
  if (r.action === 'revoke') {
    await db
      .prepare("DELETE FROM invites WHERE space=? AND token=? AND target GLOB 'career:*'")
      .bind(space, key(r.token))
      .run()
  }
  const { data, version } = await load(db, space)
  const source = careerSource(data)
  const links = sample ? [] : await active(db, space)
  if (r.action !== 'issue') return { source, version, links }
  if (r.version !== version) throw new Conflict()
  check(approvedCopy(source, r.selection), 'Review the selected roles and stories again.')
  check(links.length < 25, 'Revoke a link before creating another. You can have 25 active links.')
  const id = crypto.randomUUID(),
    expires = Date.now() + r.days * 86400000
  // A revision write prevents a concurrent edit or clear from racing approval.
  await commit(
    db,
    space,
    version,
    data,
    data,
    { type: 'employer', action: 'issue' },
    {
      space,
      token: key(id),
      recipient: r.recipient,
      target: prefix + JSON.stringify(r.selection),
      expires,
    },
  )
  return {
    source,
    version: version + 1,
    links: [
      {
        recipient: r.recipient,
        expires,
        token: id,
        roles: r.selection.roles.length,
        concierge: r.selection.concierge,
      },
      ...links,
    ],
  }
}
function permit(db: D1Database, actor: Actor, id: string) {
  return db
    .prepare(
      "SELECT * FROM invites WHERE token=? AND target GLOB 'career:*' AND expires>? AND (recipient=? OR space=?)",
    )
    .bind(key(id), Date.now(), actor.email.toLowerCase(), partition(actor.userId, 'personal'))
    .first<Permit>()
}
// This check uses the same one-time grant ID as the open view. Changes to
// disclosed content delete that grant in the edit transaction. No text is sent.
export async function conciergeActive(db: D1Database, actor: Actor, id: string) {
  const grant = await permit(db, actor, id)
  return (
    !!grant &&
    JSON.parse(grant.space)[1] === 'personal' &&
    parseTarget(grant.target)?.concierge === true
  )
}
export async function openProfile(
  db: D1Database,
  actor: Actor,
  id: string,
): Promise<Shared | null> {
  const grant = await permit(db, actor, id)
  if (!grant || JSON.parse(grant.space)[1] !== 'personal') return null
  const selected = parseTarget(grant.target)
  if (!selected) return null
  const { data } = await load(db, grant.space)
  const copy = approvedCopy(careerSource(data), selected)
  if (!copy || !(await permit(db, actor, id))) return null
  return { copy, expires: grant.expires, concierge: selected.concierge }
}
