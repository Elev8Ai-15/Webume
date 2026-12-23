import { check } from './studio.ts'
import { load, commit, partition, Conflict, type Actor } from './store.ts'
import { access, stripeAction, type TestSettings } from './stripe-test.ts'
import { sweep } from './reconciliation.ts'
import {
  createRenewalDemo,
  renewalRequest,
  renewalChange,
  renewalView,
  denied,
} from './renewals.ts'

export async function renewals(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: TestSettings = {},
  now = Date.now(),
  fetcher: typeof fetch = fetch,
) {
  const { mode, org, as, cmd, version } = renewalRequest.parse(raw)
  const demo = mode === 'sample'
  const home = partition(actor.userId, mode)
  let space = home
  check(!as || (demo && org), denied)
  if (org && !demo) {
    // Joined organization permits already point to the owner's partition. Never accept a space or account from the client.
    const link = await db
      .prepare(
        'SELECT space FROM invites WHERE target=? AND recipient=? AND expires>? AND space<>?',
      )
      .bind('org:' + org, actor.email.toLowerCase(), now, home)
      .first<{ space: string }>()
    if (link) {
      check(JSON.parse(link.space)[1] === 'personal', denied)
      space = link.space
    }
  }
  const owner = JSON.parse(space)[0] as string
  const current = await load(db, space)
  const s = structuredClone(current.data)
  let o = s.organizations.find((t) => t.id === org)
  check(!org || o, denied)
  const buyer = space !== home || !!as
  const m = buyer ? o?.members.find((x) => x.id === o?.renewals?.[0]?.reader) : undefined
  if (buyer)
    check(
      m &&
        m.role === 'reader' &&
        m.joined &&
        !m.removed &&
        !o?.paused &&
        (demo ||
          (m.account === actor.userId &&
            m.email === actor.email.toLowerCase() &&
            (!m.reservedFor || m.reservedFor === actor.userId))),
      denied,
    )
  const sandbox = !demo && access(env, owner).checkout
  let checkout: string | undefined
  if (cmd) {
    if (version !== current.version) throw new Conflict()
    if (cmd.type === 'demo') {
      check(!org && !as && demo, denied)
      o = createRenewalDemo(s, mode, now)
    } else {
      check(o, denied)
      const remote = renewalChange(s, o, m, mode, cmd, now)
      if (remote) {
        check(sandbox && m, 'Connect the Stripe test account first.')
        if (remote.type === 'refresh') {
          await sweep(o, owner, env, now, fetcher, false, 1, remote.id)
        } else {
          checkout = await stripeAction(
            o,
            { type: remote.type, id: remote.id, confirm: true },
            env,
            owner,
            now,
            fetcher,
            { renewal: true },
          )
          o.log.unshift({
            by: actor.email,
            at: now,
            detail:
              remote.type === 'checkout' ? 'Requested renewal checkout' : 'Stopped monthly renewal',
          })
        }
      }
    }
    check(JSON.stringify(s).length < 600000 && o.log.length <= 800, 'Pilot storage limit reached.')
    await commit(db, space, current.version, current.data, s, {
      type: 'renewals',
      action: cmd.type,
    })
  }
  return {
    ...renewalView(s, o, m, mode, now),
    version: current.version + (cmd ? 1 : 0),
    sandbox,
    checkout,
  }
}
export type RenewalSnapshot = Awaited<ReturnType<typeof renewals>>
