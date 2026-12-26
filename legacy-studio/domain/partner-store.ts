import { sampleMarket, sampleShop } from './market-fixture.ts'
import { load, commit, Conflict, partition, type Actor } from './store.ts'
import { check } from './studio.ts'
import { requestSchema, change, newOrg, project, type Member } from './partners.ts'

export async function partners(db: D1Database, actor: Actor, input: unknown, now = Date.now()) {
  const { mode, orgId, as, version, cmd } = requestSchema.parse(input)
  const demo = mode === 'sample',
    email = actor.email.toLowerCase()
  check(!as || demo, 'Role switching is restricted to samples.')
  const home = partition(actor.userId, mode)
  const local = await load(db, home)
  const creating = cmd?.type === 'create'
  const list = local.data.organizations.map((o) => ({
    id: o.id,
    name: o.name,
    role: 'owner',
    pending: false,
  }))
  if (demo && !list.length)
    list.push({ id: 'harbor', name: 'Harbor Packaging', role: 'owner', pending: false })
  if (demo && orgId === sampleShop && !list.some((o) => o.id === sampleShop))
    list.push({ id: sampleShop, name: 'Northstar Supply', role: 'owner', pending: false })
  const destinations = new Map<string, string>()
  if (!demo) {
    const rows = await db
      .prepare(
        `SELECT i.space,r.id,json_extract(r.data,'$.name') AS name,json_extract(r.data,'$.members') AS members FROM invites i JOIN records r
    ON r.space=i.space AND r.kind='organizations' AND r.id=substr(i.target,5)
    WHERE i.recipient=? AND i.space<>? AND i.target LIKE 'org:%' AND i.expires>?
    ORDER BY i.rowid DESC LIMIT 50`,
      )
      .bind(email, home, now)
      .all<{ space: string; id: string; name: string; members: string }>()
    for (const row of rows.results) {
      const members: Member[] = JSON.parse(row.members)
      const v = members.find(
        (x) =>
          x.email === email &&
          (!x.reservedFor || x.reservedFor === actor.userId) &&
          !x.removed &&
          (x.joined ? x.account === actor.userId : x.expires > now),
      )
      if (!v) continue
      list.push({ id: row.id, name: row.name, role: v.role, pending: !v.joined })
      destinations.set(row.id, row.space)
    }
  }
  const chosen = creating ? undefined : (orgId ?? list[0]?.id)
  check(!chosen || list.some((o) => o.id === chosen), 'Organization access unavailable.')
  const space = (chosen && destinations.get(chosen)) || home
  const current = space === home ? local : await load(db, space)
  if (cmd && (version !== current.version || (!creating && !orgId))) throw new Conflict()
  const s = structuredClone(current.data)
  if (demo && !s.organizations.length)
    s.organizations.push(newOrg('Harbor Packaging', true, now, true))
  if (demo && chosen === sampleShop) sampleMarket(s, now)
  let o = s.organizations.find((v) => v.id === chosen)
  let m: Member | undefined
  let acting = actor
  if (creating) {
    check(
      !as && !orgId && s.organizations.length < 12,
      'Create an organization from your owner account. Limit 12.',
    )
    check(
      !s.organizations.some((x) => x.name.toLowerCase() === cmd.name.toLowerCase()),
      'Use a distinct organization name.',
    )
    o = newOrg(cmd.name, demo, now)
    s.organizations.unshift(o)
    list.unshift({ id: o.id, name: o.name, role: 'owner', pending: false })
  } else if (chosen) {
    check(o, 'Organization unavailable.')
    if (space !== home || as) {
      m = o.members.find(
        (v) =>
          !v.removed &&
          (!o?.rollout || v.releasedAt) &&
          (as ? v.id === as : v.email === email) &&
          (!v.reservedFor || v.reservedFor === actor.userId) &&
          (v.joined ? as || v.account === actor.userId : v.expires > now),
      )
      check(m, 'Membership unavailable.')
      if (as) acting = { userId: m.account ?? 'demo-' + m.id, email: m.email, fullName: null }
    }
  }
  if (cmd) {
    check(o, 'Select an organization.')
    const invalidate = creating ? undefined : change(s, o, m, cmd, acting, now, mode)
    if (creating) check(JSON.stringify(s).length < 600000, 'Pilot storage limit reached.')
    await commit(db, space, current.version, current.data, s, {
      type: 'partners',
      action: cmd.type,
      org: o,
      invalidate,
    })
    if (cmd.type === 'join') {
      const item = list.find((v) => v.id === o.id)
      if (item) item.pending = false
    }
  }
  return {
    list,
    version: current.version + (cmd ? 1 : 0),
    ownerVersion: local.version + (cmd && space === home ? 1 : 0),
    view: o ? project(s, o, m, now, demo) : null,
    actors:
      demo && o
        ? o.members
            .filter((x) => !x.removed && (x.joined || x.expires > now))
            .map((x) => ({ id: x.id, role: x.role, email: x.email }))
        : [],
  }
}
export type Snapshot = Awaited<ReturnType<typeof partners>>
