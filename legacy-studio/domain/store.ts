import { sample, empty, check, transition, type Studio, type Mode, type Command } from './studio.ts'

import { invalidated } from './profile-links.ts'

export type Actor = { userId: string; email: string; fullName: string | null }
export const partition = (id: string, mode: Mode) => JSON.stringify([id, mode])
const sections = ['chapters', 'cases', 'tickets', 'credits', 'stories', 'organizations'] as const
function entries(s: Studio) {
  const rows = new Map<string, string>()
  rows.set('profile:header', JSON.stringify(s.profile))
  if (s.sales) rows.set('sales:book', JSON.stringify(s.sales))
  rows.set('meta:chapterOrder', JSON.stringify(s.chapters.map((c) => c.id)))
  for (const key of sections)
    for (const item of s[key]) rows.set(key + ':' + item.id, JSON.stringify(item))
  return rows
}
export async function load(db: D1Database, space: string) {
  const [, mode] = JSON.parse(space) as [string, Mode]
  const [head, rows] = await db.batch<{ version: number; kind: string; data: string }>([
    db
      .prepare('SELECT version FROM revisions WHERE space=? ORDER BY version DESC LIMIT 1')
      .bind(space),
    db.prepare('SELECT kind,data FROM records WHERE space=? ORDER BY rowid DESC').bind(space),
  ])
  const version = head.results[0]?.version ?? 0
  const data = !version && mode === 'sample' ? sample() : empty()
  for (const r of rows.results) {
    if (r.kind === 'sales') data.sales = JSON.parse(r.data)
    if (r.kind === 'profile') data.profile = JSON.parse(r.data)
    for (const key of sections) if (r.kind === key) data[key].push(JSON.parse(r.data))
  }
  const order = rows.results.find((r) => r.kind === 'meta')
  if (order) {
    const ids: string[] = JSON.parse(order.data)
    const index = new Map(ids.map((id, i) => [id, i]))
    data.chapters.sort((a, b) => (index.get(a.id) ?? ids.length) - (index.get(b.id) ?? ids.length))
  }
  for (const arr of [data.cases, data.tickets, data.credits, data.stories])
    arr.sort((a, b) => b.at - a.at)
  return { version, data }
}
export class Conflict extends Error {}
type Permit = {
  token: string
  recipient: string
  target: string
  space: string
  expires: number
  path?: string
  activity?: string
}
export async function commit(
  db: D1Database,
  space: string,
  version: number,
  old: Studio,
  next: Studio,
  cmd:
    | Command
    | {
        type: 'billing' | 'sales' | 'retention' | 'renewals' | 'executive' | 'employer'
        action: string
      }
    | {
        type: 'partners'
        action: string
        org: Studio['organizations'][number]
        invalidate?: string
      },
  permit?: Permit,
) {
  const q = (sql: string, ...args: (string | number | null)[]) => db.prepare(sql).bind(...args)
  const statements = [
    q(
      'INSERT INTO revisions(space,version,action,recorded) VALUES (?,?,?,?)',
      space,
      version + 1,
      'action' in cmd ? cmd.type + '.' + cmd.action : cmd.type,
      Date.now(),
    ),
  ]
  const before = version ? entries(old) : new Map<string, string>(),
    after = entries(next)
  if (cmd.type === 'clear') {
    statements.push(
      q('DELETE FROM records WHERE space=?', space),
      q('DELETE FROM invites WHERE space=?', space),
    )
    before.clear()
  }
  if (!('action' in cmd) && cmd.type !== 'clear' && JSON.parse(space)[1] === 'personal') {
    const grants = await db
      .prepare("SELECT token,target FROM invites WHERE space=? AND target GLOB 'career:*'")
      .bind(space)
      .all<{ target: string; token: string }>()
    for (const token of invalidated(old, next, grants.results))
      statements.push(q('DELETE FROM invites WHERE space=? AND token=?', space, token))
  }
  if (cmd.type === 'employer')
    statements.push(
      q(
        "DELETE FROM invites WHERE space=? AND target GLOB 'career:*' AND expires<=?",
        space,
        Date.now(),
      ),
    )
  for (const key of before.keys())
    if (!after.has(key))
      statements.push(
        q('DELETE FROM records WHERE space=? AND kind=? AND id=?', space, ...key.split(':')),
      )
  const updates = [...after].filter(([k, v]) => before.get(k) !== v).reverse()
  for (let i = 0; i < updates.length; i += 18) {
    const chunk = updates.slice(i, i + 18)
    statements.push(
      q(
        'INSERT INTO records(space,kind,id,data) VALUES ' +
          chunk.map(() => '(?,?,?,?)').join(',') +
          ' ON CONFLICT(space,kind,id) DO UPDATE SET data=excluded.data',
        ...chunk.flatMap(([k, v]) => [space, ...k.split(':'), v]),
      ),
    )
  }
  if (
    'id' in cmd &&
    cmd.id &&
    !['saveStory', 'deleteStory', 'includeStory', 'hideStory'].includes(cmd.type)
  )
    statements.push(q('DELETE FROM invites WHERE space=? AND target=?', space, cmd.id))
  if (cmd.type === 'withdraw') {
    // A reviewer invitation for an unsettled ticket points to the ticket, not the case.
    statements.push(
      q(
        "DELETE FROM invites WHERE space=? AND target IN (SELECT id FROM records WHERE space=? AND kind='tickets' AND json_extract(data,'$.match')=?)",
        space,
        space,
        cmd.id,
      ),
    )
  }
  // A campaign permits a new request. Returning to a saved request always requires
  // its original account. Commit both lookups with the corresponding revision.
  if (cmd.type === 'sales' && JSON.parse(space)[1] === 'personal') {
    if (['open', 'close'].includes(cmd.action)) {
      statements.push(q("DELETE FROM invites WHERE space=? AND target='sales:offer'", space))
      for (const offer of next.sales?.offers ?? [])
        statements.push(
          q(
            "INSERT INTO invites(token,space,target,recipient,expires) VALUES(?,?,'sales:offer','campaign',?)",
            'offer-' + offer.id,
            space,
            offer.expires,
          ),
        )
    }
    if (cmd.action === 'choose' || cmd.action === 'withdraw') {
      const before = old.sales?.leads ?? []
      const after = next.sales?.leads ?? []
      for (const l of before) {
        if (l.account && !after.some((x) => x.id === l.id && x.account === l.account))
          statements.push(
            q(
              "DELETE FROM invites WHERE space=? AND target='sales:buyer' AND token=?",
              space,
              'buyer-' + l.id,
            ),
          )
      }
      for (const l of after) {
        if (l.account && !before.some((x) => x.id === l.id))
          statements.push(
            q(
              "INSERT INTO invites(token,space,target,recipient,expires) VALUES(?,?,'sales:buyer',?,?)",
              'buyer-' + l.id,
              space,
              'account:' + l.account,
              Number.MAX_SAFE_INTEGER,
            ),
          )
      }
    }
  }
  if (cmd.type === 'partners' && JSON.parse(space)[1] === 'personal') {
    const target = 'org:' + cmd.org.id
    // Keep registration and per-account return links in the same transaction as the team.
    if (
      [
        'access.open',
        'access.close',
        'access.reserve',
        'access.cancelSeat',
        'access.apply',
      ].includes(cmd.action)
    ) {
      const gate = cmd.org.enrollment?.gate
      const link = 'pilot:' + cmd.org.id
      statements.push(q('DELETE FROM invites WHERE space=? AND target=?', space, link))
      const seats = cmd.org.enrollment?.reservations
      if (seats?.length)
        statements.push(
          q(
            `INSERT INTO invites(token,space,target,recipient,expires)
          SELECT 'gate-' || json_extract(value,'$.code'), ?, ?, 'named', json_extract(value,'$.expires')
          FROM json_each(?)`,
            space,
            link,
            JSON.stringify(seats),
          ),
        )
      if (gate)
        statements.push(
          q(
            'INSERT INTO invites(token,space,target,recipient,expires) VALUES(?,?,?,?,?)',
            'gate-' + gate.code,
            space,
            link,
            'pilot',
            gate.expires,
          ),
        )
    }
    if (cmd.action === 'access.apply') {
      const a = cmd.org.enrollment!.applications[0]
      statements.push(
        q(
          'INSERT INTO invites(token,space,target,recipient,expires) VALUES(?,?,?,?,?)',
          'entry-' + a.id,
          space,
          'application:' + cmd.org.id,
          'account:' + a.user,
          Number.MAX_SAFE_INTEGER,
        ),
      )
    }
    if (cmd.invalidate)
      statements.push(q('DELETE FROM invites WHERE space=? AND target=?', space, cmd.invalidate))
    if (['invite', 'join', 'remove', 'rollout.release', 'rollout.hold'].includes(cmd.action)) {
      statements.push(q('DELETE FROM invites WHERE space=? AND target=?', space, target))
      for (const m of cmd.org.members)
        if (!m.removed && (!cmd.org.rollout || m.releasedAt))
          statements.push(
            q(
              'INSERT INTO invites(token,space,target,recipient,expires) VALUES(?,?,?,?,?)',
              'org-' + m.id,
              space,
              target,
              m.email,
              m.joined ? Number.MAX_SAFE_INTEGER : m.expires,
            ),
          )
    }
  }
  if (permit)
    statements.push(
      q(
        'INSERT INTO invites(token,space,target,recipient,expires,profile_path,activity) VALUES(?,?,?,?,?,?,?)',
        permit.token,
        space,
        permit.target,
        permit.recipient,
        permit.expires,
        permit.path ?? null,
        permit.activity ?? null,
      ),
    )
  try {
    await db.batch(statements)
  } catch (e) {
    if (/UNIQUE|constraint failed/i.test(String(e))) throw new Conflict()
    throw e
  }
}
export async function apply(
  db: D1Database,
  actor: Actor,
  mode: Mode,
  version: number,
  cmd: Command,
) {
  const space = partition(actor.userId, mode)
  const v = await load(db, space)
  if (v.version !== version) throw new Conflict()
  if (cmd.type === 'clear' && mode === 'personal')
    check(
      !v.data.organizations.some((o) =>
        o.commerce?.terms.some(
          (t) =>
            t.refundPending ||
            (t.subscription && !t.stop && t.subscriptionState !== 'canceled') ||
            (!t.paid && !t.voided && (t.session || t.reserved)),
        ),
      ),
      'Resolve open checkouts, subscriptions and pending refunds before clearing this workspace.',
    )
  const data = transition(v.data, cmd, { mode })
  let invite: Permit | undefined
  if (cmd.type === 'invite') {
    check(cmd.email !== actor.email.toLowerCase(), 'Choose a reviewer other than yourself.')
    invite = {
      token: crypto.randomUUID(),
      space,
      recipient: cmd.email,
      target: cmd.id,
      expires: Date.now() + 86400000,
    }
  }
  await commit(db, space, version, v.data, data, cmd, invite)
  return { data, version: version + 1, token: invite?.token }
}
// The owner identity is resolved only from the permit, never supplied by a reviewer.
export async function assigned(db: D1Database, actor: Actor, token: string, cmd?: Command) {
  const p = await db.prepare('SELECT * FROM invites WHERE token=?').bind(token).first<Permit>()
  check(
    p &&
      !p.target.includes(':') &&
      p.expires > Date.now() &&
      p.recipient === actor.email.toLowerCase() &&
      p.space !== partition(actor.userId, 'personal'),
    'Review link is unavailable for this account or has expired.',
  )
  const { data, version } = await load(db, p.space)
  // Recheck after the snapshot to detect revocations during a concurrent request.
  check(
    !!(await db.prepare('SELECT token FROM invites WHERE token=?').bind(token).first()),
    'This link was revoked.',
  )
  const t = data.tickets.find((t) => t.id === p.target && !t.score)
  const c = data.cases.find((c) =>
    t
      ? c.id === t.match && c.status === 'Approved' && c.consent
      : c.id === p.target && c.status === 'In review',
  )
  check(c || (t && !t.match), 'Review closed.')
  if (!cmd) return { ticket: t, entry: c, target: p.target }
  check(
    (cmd.type === 'score' || cmd.type === 'review') &&
      cmd.id === p.target &&
      cmd.type === (t ? 'score' : 'review'),
    'Wrong review target.',
  )
  const next = transition(data, cmd, { mode: 'personal', reviewer: actor.email })
  await commit(db, p.space, version, data, next, cmd)
  return { done: true }
}
