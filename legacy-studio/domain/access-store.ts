import { contributionDemo } from './contribution-demo.ts'
import {
  accessChange,
  accessView,
  applicantFor,
  enrollmentRequest,
  sampleApplicant,
  reservedSeats,
} from './access.ts'
import { commit, Conflict, load, partition, type Actor } from './store.ts'
import { check } from './studio.ts'
import { newOrg } from './partners.ts'
import { access, type TestSettings } from './stripe-test.ts'
import { connectTest } from './connect-test.ts'

export async function enroll(
  db: D1Database,
  actor: Actor,
  raw: unknown,
  env: TestSettings = {},
  now = Date.now(),
  request: typeof fetch = fetch,
) {
  const { mode, as, orgId, code, entry, cmd, version } = enrollmentRequest.parse(raw)
  const demo = mode === 'sample'
  check(!as || demo, 'Sample roles are unavailable here.')
  const remote = !!(code || entry)
  check(!remote || (!demo && !orgId && !(code && entry)), 'Use one registration link.')
  const home = partition(actor.userId, mode)
  let space = home,
    target = orgId
  const visitor = remote ? actor : as ? sampleApplicant(as) : undefined
  if (remote) {
    const link = await db
      .prepare('SELECT space,target,recipient FROM invites WHERE token=? AND expires>?')
      .bind(code ? 'gate-' + code : 'entry-' + entry, now)
      .first<{ space: string; target: string; recipient: string }>()
    check(
      link &&
        link.space !== home &&
        JSON.parse(link.space)[1] === 'personal' &&
        (code
          ? link.target.startsWith('pilot:')
          : link.target.startsWith('application:') && link.recipient === 'account:' + actor.userId),
      'This registration is unavailable for your account or the link expired.',
    )
    space = link.space
    target = link.target.split(':')[1]
  }
  const owner = JSON.parse(space)[0] as string
  const current = await load(db, space)
  if (cmd && version !== current.version) throw new Conflict()
  const s = structuredClone(current.data)
  if (demo && !s.organizations.length)
    s.organizations.push(newOrg('Harbor Packaging', true, now, true))
  let o = target ? s.organizations.find((x) => x.id === target) : s.organizations[0]
  check(!target || o, 'Choose an available organization.')
  if (code) {
    const gate = o?.enrollment?.gate
    const valid =
      o &&
      reservedSeats(o, now).some((x) => x.code === code && x.email === actor.email.toLowerCase())
    check(
      o &&
        !o.paused &&
        (valid || (gate?.code === code && gate.expires > now && !reservedSeats(o, now).length)),
      'This registration is unavailable for your account or the link expired.',
    )
  }
  if (entry) check(o && applicantFor(o, actor)?.id === entry, 'This request is not available.')
  let redirect: string | undefined
  if (cmd) {
    check(o && target, 'Select an organization first.')
    if (cmd.type === 'reserve')
      check(
        !visitor && (demo || cmd.email !== actor.email.toLowerCase()),
        'Use a different account for each role.',
      )
    if (cmd.type === 'apply') check(demo || code, 'Use a current registration link.')
    if (cmd.type === 'showcase') {
      check(demo && !visitor, 'The walkthrough is only available to sample owners.')
      o = contributionDemo(s, now)
    } else if (!demo && ['connect', 'link', 'probe', 'verify'].includes(cmd.type)) {
      check(JSON.stringify(s).length < 596000 && o.log.length < 798, 'Pilot storage limit reached.')
      redirect = await connectTest(o, owner, visitor, cmd, env, now, request)
    } else accessChange(s, o, visitor, cmd, now, demo)
    if (!['revoke', 'close', 'withdraw', 'retire', 'cancelSeat'].includes(cmd.type))
      check(
        JSON.stringify(s).length < 600000 && o.log.length <= 800,
        'Pilot storage limit reached.',
      )
    const action =
      cmd.type === 'activate'
        ? 'join'
        : cmd.type === 'withdraw' || cmd.type === 'revoke'
          ? 'remove'
          : 'access.' + cmd.type
    await commit(db, space, current.version, current.data, s, {
      type: 'partners',
      action,
      org: o,
    })
  }
  const applications =
    demo || visitor
      ? []
      : (
          await db
            .prepare(
              `SELECT substr(i.token,7) AS id,json_extract(r.data,'$.name') AS name FROM invites i JOIN records r
    ON r.space=i.space AND r.kind='organizations' AND r.id=substr(i.target,13)
    WHERE i.recipient=? AND i.target LIKE 'application:%' ORDER BY i.rowid DESC LIMIT 50`,
            )
            .bind('account:' + actor.userId)
            .all<{ id: string; name: string }>()
        ).results
  const sandbox = !demo && access(env, owner).checkout
  return {
    version: current.version + (cmd ? 1 : 0),
    redirect,
    organizations: visitor ? [] : s.organizations.map(({ id, name }) => ({ id, name })),
    applications,
    sandbox,
    connect: sandbox && env.WEBUME_TEST_CONNECT === 'enabled',
    view: o ? accessView(o, visitor, now) : undefined,
  }
}
export type AccessSnapshot = Awaited<ReturnType<typeof enroll>>
