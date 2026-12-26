import { liveAction } from './live-payments.ts'
import { commit, load, Conflict, partition, type Actor } from './store.ts'
import {
  betaRequest,
  betaSession,
  ownTeams,
  creating,
  offline,
  seat,
  unavailable,
  type Entry,
  type BetaTeam,
} from './beta.ts'
import { access } from './stripe-test.ts'
import {
  serviceState,
  emailAction,
  customerCheckout,
  checkCatalog,
  type RolloutSettings,
} from './rollout-services.ts'
import { check, type Mode } from './studio.ts'

export type BetaSnapshot = {
  mode: Mode
  at: number
  version: number
  homeVersion: number
  list: Entry[]
  team?: BetaTeam
  checkout?: string
}

// Only discover seats granted to the signed-in account. Recheck the live team after lookup.
export async function betaDesk(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: RolloutSettings = {},
  now = Date.now(),
  request: typeof fetch = fetch,
): Promise<BetaSnapshot> {
  const input = betaRequest.parse(raw)
  const { cmd, mode, org, as, version } = input
  const demo = mode === 'sample'
  check(!as || (demo && org), unavailable)
  check(!cmd || (creating(cmd) ? !org && !as : !!org), unavailable)
  const home = partition(actor.userId, mode)
  const local = await load(db, home)
  const list = ownTeams(local.data, input.rollout || input.commerce, demo && input.commerce)
  check(!input.rollout || (!as && !input.commerce), unavailable)
  check(!input.commerce || !as, unavailable)
  const spaces = new Map<string, string>()
  if (!demo && !input.rollout) {
    const result = await db
      .prepare(
        `SELECT i.space,r.id,json_extract(r.data,'$.name') AS name,
 json_extract(m.value,'$.role') AS role
 FROM invites i JOIN records r ON i.space=r.space AND r.kind='organizations' AND r.id=substr(i.target,5)
 JOIN json_each(r.data,'$.members') m ON i.token='org-'||json_extract(m.value,'$.id')
 WHERE i.target LIKE 'org:%' AND i.recipient=? AND i.expires>? AND i.space<>?
 AND json_extract(i.space,'$[1]')='personal' AND json_extract(r.data,'$.beta') IS NOT NULL
 AND (?=0 OR (json_extract(r.data,'$.rollout') IS NOT NULL AND json_extract(r.data,'$.commerce.payer')=json_extract(m.value,'$.id')))
 AND (json_extract(r.data,'$.rollout') IS NULL OR json_extract(m.value,'$.releasedAt') IS NOT NULL)
 AND json_extract(m.value,'$.email')=i.recipient AND json_extract(m.value,'$.removed') IS NULL
 AND coalesce(json_extract(m.value,'$.reservedFor'),?)=?
 AND ((json_extract(m.value,'$.joined') IS NULL AND json_extract(m.value,'$.expires')>?)
 OR json_extract(m.value,'$.account')=?)
 ORDER BY i.rowid DESC LIMIT 50`,
      )
      .bind(
        actor.email.toLowerCase(),
        now,
        home,
        input.commerce ? 1 : 0,
        actor.userId,
        actor.userId,
        now,
        actor.userId,
      )
      .all<Entry & { space: string }>()
    for (const { space, ...row } of result.results) {
      spaces.set(row.id, space)
      list.push(row)
    }
  }
  const target = creating(cmd) ? undefined : (org ?? list[0]?.id)
  check(!target || list.some((x) => x.id === target), unavailable)
  const space = (target && spaces.get(target)) || home
  const remote = space !== home
  const current = remote ? await load(db, space) : local
  if (cmd && version !== current.version) throw new Conflict()
  const result: BetaSnapshot = {
    mode,
    at: now,
    version: current.version,
    homeVersion: local.version,
    list,
  }
  if (!target && !cmd) return result
  const provider = access(env, actor.userId)
  const data = structuredClone(current.data)
  const [owner] = JSON.parse(space) as [string, Mode]
  const services = serviceState(env, owner)
  const team = data.organizations.find((o) => o.id === target && o.beta && o.rollout)
  let handled = false
  let before = current.data
  if (cmd?.type === 'commercial' && !demo) {
    check(team && !as, unavailable)
    const member = remote ? seat(team, actor, now) : undefined
    check(!remote || member, unavailable)
    if (cmd.action.kind === 'authorize' || cmd.action.kind === 'checkout')
      check(
        JSON.stringify(data).length < 575000,
        'Leave room for payment records before starting a new term.',
      )
    result.checkout = await liveAction(
      data,
      team,
      member,
      cmd.action,
      owner,
      env,
      now,
      request,
      async () => {
        await commit(db, space, result.version, before, data, {
          type: 'partners',
          action: 'commerce.reserve',
          org: team,
        })
        before = structuredClone(data)
        result.version++
        if (!remote) result.homeVersion++
      },
    )
    handled = true
  }
  if (
    cmd &&
    !demo &&
    ['sendInvite', 'checkDelivery', 'checkPrices', 'checkoutBeta', 'syncBeta'].includes(cmd.type)
  ) {
    check(
      team && !team.paused && JSON.stringify(data).length < 595000 && team.log.length < 798,
      'Choose a current controlled team with room for activity.',
    )
    if (cmd.type === 'checkoutBeta' || cmd.type === 'syncBeta') {
      check(remote && !as && services.sandbox, unavailable)
      result.checkout = await customerCheckout(
        team,
        seat(team, actor, now),
        cmd.type,
        env,
        owner,
        now,
        request,
      )
    } else {
      check(!remote && !as, unavailable)
      if (cmd.type === 'checkPrices') await checkCatalog(team, services, env, now, request)
      else if (cmd.type === 'sendInvite' || cmd.type === 'checkDelivery')
        await emailAction(team, cmd, services, env, now, request, async () => {
          await commit(db, space, result.version, before, data, {
            type: 'partners',
            action: 'rollout.reserve',
            org: team,
          })
          before = structuredClone(data)
          result.version++
          result.homeVersion++
        })
    }
    handled = true
  }
  const row = betaSession(
    data,
    actor,
    { ...input, org: target, cmd: handled ? undefined : cmd },
    now,
    remote,
    demo || remote
      ? offline
      : {
          configured: provider.checkout,
          scheduled: provider.checkout && env.WEBUME_TEST_RECONCILE === 'enabled',
          destination: provider.connect,
        },
    services,
  )
  if (cmd) {
    check(!(input.rollout || input.commerce) || row.org.rollout, unavailable)
    await commit(db, space, result.version, before, data, {
      type: 'partners',
      action:
        cmd.type === 'commercial'
          ? 'commerce.' + cmd.action.kind
          : handled
            ? 'rollout.' + cmd.type
            : row.action,
      org: row.org,
    })
    result.version++
    if (!remote) result.homeVersion++
    if (creating(cmd)) list.unshift({ id: row.org.id, name: row.org.name, role: 'owner' })
  }
  result.team = row.team
  return result
}
