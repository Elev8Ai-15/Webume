import { check } from './studio.ts'
import {
  salesRequest,
  salesChange,
  salesView,
  myLead,
  sampleBuyer,
  billingTarget,
  type Visitor,
} from './sales.ts'
import { commit, Conflict, load, partition, type Actor } from './store.ts'
import { serviceState, type RolloutSettings } from './rollout-services.ts'
import { access, stripeAction } from './stripe-test.ts'
import { sweep } from './reconciliation.ts'
import type { Organization } from './partners.ts'

export async function sales(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: RolloutSettings = {},
  now = Date.now(),
  fetcher: typeof fetch = fetch,
) {
  const { mode, buyer, code, request, cmd, version } = salesRequest.parse(raw)
  const demo = mode === 'sample'
  const home = partition(actor.userId, mode)
  let space = home
  const unavailable = 'This link is unavailable for your account or has expired.'
  check(!buyer || demo, unavailable)
  check(!(code && request) && (!demo || (!code && !request)), unavailable)
  if (code || request) {
    const link = await db
      .prepare('SELECT space,target,recipient FROM invites WHERE token=? AND expires>?')
      .bind(code ? 'offer-' + code : 'buyer-' + request, now)
      .first<{ space: string; target: string; recipient: string }>()
    check(
      link &&
        link.space !== home &&
        JSON.parse(link.space)[1] === 'personal' &&
        (code
          ? link.target === 'sales:offer'
          : link.target === 'sales:buyer' && link.recipient === 'account:' + actor.userId),
      unavailable,
    )
    space = link.space
  }
  const owner = JSON.parse(space)[0] as string
  const current = await load(db, space)
  const s = structuredClone(current.data)
  let v: Visitor | undefined = buyer ? sampleBuyer(buyer) : undefined
  if (code) {
    const offer = s.sales?.offers.find((x) => x.id === code && x.expires > now)
    check(offer, unavailable)
    v = { actor, source: offer.source, host: offer.host }
  } else if (request) {
    v = { actor, request, source: 'Direct', host: '' }
    myLead(s, v)
  }
  const sandbox = !demo && access(env, owner).checkout
  let checkout: string | undefined
  if (cmd) {
    if (version !== current.version) throw new Conflict()
    let team: Organization | undefined
    if (!demo && (cmd.type === 'checkout' || cmd.type === 'refresh' || cmd.type === 'stop')) {
      check(sandbox && request && v, 'Test checkout is not available.')
      const { o, bill } = billingTarget(s, v, mode, cmd.type)
      if (cmd.type === 'refresh') {
        await sweep(o, owner, env, now, fetcher, false, 1, bill.id)
      } else {
        checkout = await stripeAction(
          o,
          { type: cmd.type, id: bill.id, confirm: true },
          env,
          owner,
          now,
          fetcher,
          request,
        )
        o.log.unshift({
          at: now,
          by: actor.email,
          detail:
            cmd.type === 'checkout' ? 'Requested test checkout' : 'Requested end of test renewal',
        })
      }
    } else team = salesChange(s, mode, actor, v, cmd, now)
    if (!['withdraw', 'close'].includes(cmd.type))
      check(JSON.stringify(s).length < 600000, 'Pilot capacity reached.')
    await commit(
      db,
      space,
      current.version,
      current.data,
      s,
      team
        ? { type: 'partners', action: cmd.type === 'join' ? 'join' : 'invite', org: team }
        : { type: 'sales', action: cmd.type },
    )
    if (v && cmd.type === 'withdraw') v = { ...v, request: undefined }
  }
  // A request identifier alone conveys no read access. Return only the account's own links.
  const mine =
    demo || v
      ? []
      : (
          await db
            .prepare(
              `SELECT substr(i.token,7) AS id,json_extract(l.value,'$.host') AS host FROM invites i JOIN records r ON r.space=i.space AND r.kind='sales' AND r.id='book' JOIN json_each(r.data,'$.leads') l ON json_extract(l.value,'$.id')=substr(i.token,7) WHERE i.recipient=? AND i.target='sales:buyer' AND json_extract(l.value,'$.email')=? ORDER BY i.rowid DESC LIMIT 80`,
            )
            .bind('account:' + actor.userId, actor.email.toLowerCase())
            .all<{ id: string; host: string }>()
        ).results
  const flags = serviceState(env, owner)
  const p = flags.payments
  return {
    readiness:
      !v && !demo
        ? {
            catalog: flags.catalog,
            buyers: !!p?.buyers.length,
            checkout: !!p?.checkout,
            monitoring: !!p?.monitor,
            refunds: !!p?.refunds,
            mail: !!p?.sender && flags.mail,
          }
        : undefined,
    version: current.version + (cmd ? 1 : 0),
    sandbox,
    checkout,
    mine,
    view: salesView(s, mode, v, now),
  }
}
export type SalesSnapshot = Awaited<ReturnType<typeof sales>>
