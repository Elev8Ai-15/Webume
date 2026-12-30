import { z } from 'zod'
import { activityRequest, emptyActivity } from './activity-store.ts'
import { careerSource } from './stories.ts'
import {
  approvedCopy,
  parseTarget,
  prefix,
  pathName,
  routeName,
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
      slug: pathName.optional(),
      insights: z.boolean().optional(),
      consent: z.literal(true),
    })
    .strict(),
  z.object({ action: z.literal('revoke'), token }).strict(),
  z.object({ action: z.literal('insights') }).strict(),
  z
    .object({ action: z.literal('disableInsights'), path: routeName, confirm: z.literal(true) })
    .strict(),
  z.object({ action: z.literal('open'), token }).strict(),
  z.object({ action: z.literal('check'), token }).strict(),
])
type Request = z.infer<typeof employerRequest>
export const readerRequest = z.union([
  activityRequest,
  z.object({ action: z.enum(['open', 'check']), path: routeName }).strict(),
  z.object({ action: z.enum(['open', 'check']), token }).strict(),
])
export type Locator = string | { path: string }
type Permit = {
  profile_path: string | null
  enabled?: number
  epoch?: string
  token: string
  space: string
  recipient: string
  expires: number
  target: string
}
const key = (id: string) => 'career-' + id
async function active(db: D1Database, space: string) {
  const rows = await db
    .prepare(
      "SELECT token,recipient,expires,target,profile_path,activity IS NOT NULL AS enabled FROM invites WHERE space=? AND target GLOB 'career:*' AND expires>? ORDER BY rowid DESC",
    )
    .bind(space, Date.now())
    .all<Permit>()
  return rows.results.map((g) => {
    const choice = parseTarget(g.target)
    return {
      token: g.token.slice(key('').length),
      path: g.profile_path ?? undefined,
      recipient: g.recipient,
      expires: g.expires,
      roles: choice?.roles.length ?? 0,
      concierge: choice?.concierge,
      insights: g.enabled ? true : undefined,
    }
  })
}
export async function manage(
  db: D1Database,
  actor: Actor,
  r: Exclude<Request, { action: 'open' | 'check' | 'insights' | 'disableInsights' }>,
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
  check(!r.insights || !!r.slug, 'Choose a profile URL name first.')
  // The URL is a locator. Generate its suffix independently of the private grant ID.
  const path = r.slug
    ? r.slug + '-' + crypto.randomUUID().replaceAll('-', '').slice(-16)
    : undefined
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
      path,
      activity: r.insights ? emptyActivity() : undefined,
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
        path,
        roles: r.selection.roles.length,
        concierge: r.selection.concierge,
        insights: r.insights || undefined,
      },
      ...links,
    ],
  }
}
function permit(db: D1Database, actor: Actor, id: Locator) {
  const column = typeof id === 'string' ? 'token' : 'profile_path'
  const value = typeof id === 'string' ? key(id) : id.path
  return db
    .prepare(
      "SELECT token,space,target,expires,recipient,json_extract(activity,'$.epoch') AS epoch FROM invites WHERE " +
        column +
        "=? AND target GLOB 'career:*' AND expires>? AND (recipient=? OR space=?)",
    )
    .bind(value, Date.now(), actor.email.toLowerCase(), partition(actor.userId, 'personal'))
    .first<Permit>()
}
// This check uses the same one-time grant ID as the open view. Changes to
// disclosed content delete that grant in the edit transaction. No text is sent.
export async function conciergeActive(db: D1Database, actor: Actor, id: Locator) {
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
  id: Locator,
): Promise<Shared | null> {
  const grant = await permit(db, actor, id)
  if (!grant || JSON.parse(grant.space)[1] !== 'personal') return null
  const selected = parseTarget(grant.target)
  if (!selected) return null
  const { data } = await load(db, grant.space)
  const copy = approvedCopy(careerSource(data), selected)
  const checked = await permit(db, actor, id)
  if (!copy || checked?.token !== grant.token) return null
  const activityEpoch =
    typeof id !== 'string' && checked.space !== partition(actor.userId, 'personal')
      ? checked.epoch || undefined
      : undefined
  return { copy, expires: grant.expires, concierge: selected.concierge, activityEpoch }
}
