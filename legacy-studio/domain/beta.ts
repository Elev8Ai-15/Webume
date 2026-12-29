import { z } from 'zod'
import { check, type Studio, type Mode } from './studio.ts'
import type { Actor } from './store.ts'
import { activeTicketGrant, change, newOrg, type Organization, type Member } from './partners.ts'
import { localAction, day } from './billing.ts'
import { commerceCommand, commerceView, rehearse } from './commerce.ts'
import { betaEligibility } from './beta-eligibility.ts'
import { norm, inspect } from './licenses.ts'

import {
  rolloutCommands,
  controlSeat,
  rolloutView,
  type ServiceState,
  disconnected,
} from './rollout.ts'

const confirm = z.literal(true)
const id = z.string().uuid()
const email = z.string().trim().toLowerCase().email().max(200)
const plan = z.enum(['pilot', 'team'])
const field = (n: number) => z.string().trim().min(2).max(n)
export const betaRequest = z
  .object({
    mode: z.enum(['sample', 'personal']),
    org: id.optional(),
    rollout: z.literal(true).optional(),
    commerce: z.literal(true).optional(),
    as: id.optional(),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .discriminatedUnion('type', [
        z
          .object({
            type: z.literal('createBeta'),
            controlled: z.literal(true).optional(),
            name: field(90),
            scope: field(75),
            reader: email,
            reviewer: email,
            plan,
            confirm,
          })
          .strict(),
        z
          .object({
            type: z.literal('sampleBeta'),
            rehearsal: z.literal(true).optional(),
            plan,
            confirm,
            controlled: z.literal(true).optional(),
          })
          .strict(),
        ...rolloutCommands,
        commerceCommand,
        z.object({ type: z.literal('acceptBeta'), confirm }).strict(),
        z.object({ type: z.literal('prepareBetaLicense'), confirm }).strict(),
        z.object({ type: z.literal('fundBeta'), confirm }).strict(),
        z.object({ type: z.literal('setBeta'), enabled: z.boolean(), confirm }).strict(),
        z
          .object({ type: z.literal('removeSeat'), member: z.string().min(1).max(80), confirm })
          .strict(),
        z.object({ type: z.literal('readNotices') }).strict(),
      ])
      .optional(),
  })
  .strict()
export type BetaInput = z.infer<typeof betaRequest>
export type BetaAction = NonNullable<BetaInput['cmd']>
export type Entry = { id: string; name: string; role: 'owner' | 'reader' | 'reviewer' }
export const unavailable =
  'This beta invitation is unavailable. Check your account or contact the owner.'
export const ownTeams = (s: Studio, controlled = false, practice = false): Entry[] =>
  s.organizations
    .filter(
      (o) =>
        o.beta && (!controlled || o.rollout) && (!practice || o.commerce?.account === 'sample'),
    )
    .map((o) => ({ id: o.id, name: o.name, role: 'owner' }))
export const sampleOwner: Actor = {
  userId: 'beta-sample',
  email: 'owner@example.org',
  fullName: null,
}
export const creating = (cmd?: BetaAction) =>
  cmd?.type === 'sampleBeta' || cmd?.type === 'createBeta'

export function seat(o: Organization, actor: Actor, now: number, as?: string) {
  return o.members.find(
    (m) =>
      !m.removed &&
      (!o.rollout || m.releasedAt) &&
      (m.joined || m.expires > now) &&
      (as
        ? m.id === as
        : m.email === actor.email.toLowerCase() &&
          (!m.reservedFor || m.reservedFor === actor.userId) &&
          (!m.joined || m.account === actor.userId)),
  )
}

function sampleCase(s: Studio) {
  return s.cases.find(
    (c) => c.id === 'c0' && c.consent && c.status === 'Approved' && norm(c.model) === 'atlas 40',
  )
}
function sampleActor(m: Member): Actor {
  return { userId: m.account ?? 'demo-' + m.id, email: m.email, fullName: null }
}

function create(
  s: Studio,
  actor: Actor,
  mode: Mode,
  cmd: Extract<BetaAction, { type: 'sampleBeta' | 'createBeta' }>,
  now: number,
  tour?: { name: string; reader: string },
) {
  const demo = cmd.type === 'sampleBeta'
  check(demo === (mode === 'sample'), 'Choose the creation option for this workspace.')
  const team = demo
    ? {
        name:
          tour?.name ??
          (cmd.rehearsal
            ? cmd.plan === 'pilot'
              ? 'Juniper Paper'
              : 'Elm Paper'
            : cmd.controlled
              ? 'Meridian Packaging'
              : 'Magnolia Packaging'),
        scope: 'Atlas 40',
        reader: tour?.reader ?? 'lee@example.org',
        reviewer: 'nia@example.org',
      }
    : cmd
  check(!demo || sampleCase(s), 'The approved Atlas 40 case is unavailable in Sample.')
  check(
    s.organizations.length < 12 && !s.organizations.some((o) => norm(o.name) === norm(team.name)),
    'Choose a unique team name and check the 12-organization limit.',
  )
  const o = newOrg(team.name, false, now)
  o.beta = { created: now, enabled: false }
  o.scope = team.scope
  s.organizations.unshift(o)
  for (const role of ['reader', 'reviewer'] as const)
    change(s, o, undefined, { type: 'invite', email: team[role], role }, actor, now, mode)
  localAction(o, { type: 'invoice', plan: cmd.plan }, mode, now)
  if (cmd.controlled)
    o.rollout = {
      payer: o.members.find((m) => m.role === 'reader')!.id,
      invoice: o.billing!.bills[0].id,
    }
  if (demo && cmd.rehearsal) {
    check(o.rollout, 'Choose the controlled rehearsal.')
    for (const m of o.members) {
      controlSeat(o, { type: 'release', member: m.id, confirm: true }, mode, now)
      m.betaAccepted = now
      change(s, o, m, { type: 'join', confirm: true }, sampleActor(m), now, mode)
    }
    prepareLicense(s, o, now)
    controlSeat(o, { type: 'checkPrices' }, mode, now)
    rehearse(
      s,
      o,
      undefined,
      disconnected,
      {
        kind: 'authorize',
        invoice: o.rollout.invoice,
        cents: o.billing!.bills[0].cents,
        confirm: true,
      },
      now,
    )
  }
  return o
}
// Reuse the payment rehearsal on the exact team the fictional buyer requested.
export function prepareTour(
  s: Studio,
  plan: 'team' | 'pilot',
  name: string,
  reader: string,
  now: number,
) {
  return create(
    s,
    sampleOwner,
    'sample',
    { type: 'sampleBeta', plan, controlled: true, rehearsal: true, confirm: true },
    now,
    { name, reader },
  )
}
function prepareLicense(s: Studio, o: Organization, now: number) {
  const c = sampleCase(s)
  const reviewer = o.members.find((m) => m.role === 'reviewer' && !m.removed && m.joined)
  check(
    c &&
      reviewer &&
      o.members.some((m) => !m.removed && m.joined && m.role === 'reader') &&
      !o.grants.length &&
      norm(o.scope ?? '') === norm(c.model),
    'Join both roles before the sample review. Manage any existing reviews in Organizations.',
  )
  change(
    s,
    o,
    undefined,
    {
      type: 'qualify',
      id: reviewer.id,
      scope: c.model,
      reference: 'Fictional training record',
      confirm: true,
    },
    sampleOwner,
    now,
    'sample',
  )
  change(
    s,
    o,
    undefined,
    { type: 'request', source: c.id, expert: reviewer.id, confirm: true },
    sampleOwner,
    now,
    'sample',
  )
  const id = o.grants[0].id
  change(
    s,
    o,
    reviewer,
    {
      type: 'decide',
      id,
      accept: true,
      note: 'Fictional lot comparison supports this case.',
      confirm: true,
    },
    sampleActor(reviewer),
    now,
    'sample',
  )
  change(
    s,
    o,
    undefined,
    { type: 'issue', id, days: 60, limit: 18, agreement: 'MAGNOLIA-SAMPLE', confirm: true },
    sampleOwner,
    now,
    'sample',
  )
}
function notices(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  now: number,
  status: ReturnType<typeof betaEligibility>,
) {
  const events: { key: string; title: string; text: string }[] = []
  const add = (key: string, title: string, text: string) => events.push({ key, title, text })
  if (o.paused)
    add(
      'paused',
      'Team paused',
      'Member activity is paused. The owner can restore access in Organizations.',
    )
  else if (m && !m.joined)
    add('invite', 'Invitation waiting', 'Check this team and your assigned role before you join.')
  else {
    const { bill, allowed, paymentState } = status
    const state = allowed ? 'open' : o.beta?.enabled ? 'blocked' : 'locked'
    add(
      'gate-' + state + '-' + (o.beta?.revision ?? 0),
      allowed ? 'Matching is open' : 'Matching is locked',
      allowed
        ? 'Use only authorized, redacted tickets from closed incidents.'
        : o.beta?.enabled
          ? 'A required check is no longer passing.'
          : 'The owner must enable new matches.',
    )
    if (!m) {
      const pending = o.members.filter(
        (x) => !x.removed && !x.joined && x.expires > now && (!o.rollout || x.releasedAt),
      ).length
      const held = o.members.filter(
        (x) => !x.removed && !x.releasedAt && o.rollout && x.expires > now,
      ).length
      const expired = o.members.filter((x) => !x.removed && !x.joined && x.expires <= now).length
      const joined = o.members.filter((x) => !x.removed && x.joined).length
      add(
        'seats-' + o.members.length + '-' + joined + '-' + pending + '-' + expired + '-' + held,
        'Team invitations',
        joined +
          ' joined · ' +
          pending +
          ' waiting · ' +
          expired +
          ' expired' +
          (held ? ' · ' + held + ' held' : ''),
      )
    }
    if (m?.role === 'reviewer') {
      const answers = o.runs.filter(
        (r) => r.response && !r.score && activeTicketGrant(s, o, r, now)?.expert === m.id,
      )
      if (answers.length)
        add(
          'grade-' + answers[0].id + '-' + answers.length,
          'Answer ready for review',
          'Grade the locked answer in Organizations.',
        )
      const tasks = o.grants.filter(
        (g) => g.expert === m.id && inspect(s, o, g, now) === 'Awaiting review',
      )
      if (tasks.length)
        add(
          'assigned-' + tasks[0].id + '-' + tasks.length,
          'Review requested',
          'Open your assigned cases in Organizations.',
        )
    } else {
      const ends = !!bill?.until && bill.until > now && bill.until <= now + 7 * day
      add(
        'bill-' + (bill?.id ?? 'none') + '-' + paymentState + '-' + !!bill?.stop + '-' + ends,
        paymentState === 'Funded'
          ? o.commerce && o.commerce.account !== 'sample'
            ? 'Payment confirmed'
            : 'Test payment confirmed'
          : 'Package · ' + paymentState,
        paymentState === 'Funded'
          ? bill?.stop
            ? 'Renewal stopped. Access runs to the end of this paid term.'
            : ends
              ? 'This term ends within seven days.'
              : 'The current term has uses remaining.'
          : 'Matching requires a current, verified payment.',
      )
      if (m) {
        const results = o.runs.filter((r) => r.reader === m.id && r.score)
        if (results.length)
          add(
            'result-' + results[0].id + '-' + results.length,
            'Review completed',
            'Your reviewed results are available in Organizations.',
          )
      }
      if (m?.report && m.report.expires > now && !m.report.receipt)
        add(
          'report-' + m.report.id,
          'Report available',
          'Your private pilot report is ready in Organizations.',
        )
      const p = o.renewals?.[0]
      if (p && !p.ended && !p.invoice && p.expires > now && (!m || m.id === p.reader))
        add(
          'offer-' + p.id + '-' + !!p.accepted,
          p.accepted ? 'Renewal approved' : 'Renewal proposed',
          'Open Renewals to review the next term.',
        )
    }
    if (status.licenseEnd && status.licenseEnd <= now + 7 * day)
      add(
        'license-' + status.licenseEnd,
        'License ending soon',
        'Case access expires within seven days. A new payment does not extend the license.',
      )
  }
  return events
}

type Provider = { configured: boolean; scheduled: boolean; destination: boolean }
export const offline: Provider = { configured: false, scheduled: false, destination: false }

export function betaSession(
  s: Studio,
  actor: Actor,
  input: BetaInput,
  now: number,
  remote: boolean,
  provider: Provider,
  services: ServiceState = disconnected,
) {
  const { mode, org, as, cmd } = input
  const demo = mode === 'sample'
  check(!as || (demo && org), unavailable)
  let o = s.organizations.find((x) => x.id === org && x.beta)
  if (cmd?.type === 'sampleBeta' || cmd?.type === 'createBeta') {
    check(!remote && !as && !org, unavailable)
    o = create(s, demo ? sampleOwner : actor, mode, cmd, now)
  }
  check(o && o.beta, unavailable)
  const m = remote || as ? seat(o, actor, now, as) : undefined
  check(!(remote || as) || m, unavailable)
  const principal = demo ? (m ? sampleActor(m) : sampleOwner) : actor
  const prefs = m ? undefined : o.beta
  let action = 'beta.' + cmd?.type
  if (cmd && cmd.type !== 'sampleBeta' && cmd.type !== 'createBeta') {
    check(!m || (!o.paused && !m.removed), unavailable)
    if (cmd.type === 'acceptBeta') {
      check(m && !m.joined, unavailable)
      m.betaAccepted = now
      change(s, o, m, { type: 'join', confirm: true }, principal, now, mode)
      action = 'join'
    } else if (cmd.type === 'readNotices') {
      const keys = notices(s, o, m, now, betaEligibility(s, o, mode, now)).map((n) => n.key)
      const old = m?.betaSeen ?? prefs?.seen ?? []
      check(
        keys.some((k) => !old.includes(k)),
        'These notices are already read.',
      )
      if (m) m.betaSeen = keys
      else o.beta.seen = keys
    } else {
      check(!m, 'Only the owner can change the beta.')
      switch (cmd.type) {
        case 'commercial':
          check(demo, 'Use the authenticated payment service.')
          rehearse(s, o, m, services, cmd.action, now)
          break
        case 'release':
        case 'hold':
        case 'sendInvite':
        case 'checkDelivery':
        case 'checkPrices':
        case 'simulateFailure':
        case 'assignPayer':
          controlSeat(o, cmd, mode, now)
          action = 'rollout.' + cmd.type
          break
        case 'checkoutBeta':
        case 'syncBeta':
          check(false, 'Use your customer account.')
          break
        case 'setBeta':
          check(cmd.enabled !== o.beta.enabled, 'This setting is already saved.')
          check(
            !cmd.enabled || betaEligibility(s, o, mode, now).ready,
            'Complete the required checks before enabling matches.',
          )
          o.beta.enabled = cmd.enabled
          o.beta.revision = (o.beta.revision ?? 0) + 1
          o.log.unshift({
            by: 'Owner',
            at: now,
            detail: cmd.enabled ? 'Opened beta matching' : 'Suspended beta matching',
          })
          break
        case 'removeSeat':
          change(s, o, undefined, { type: 'remove', id: cmd.member }, principal, now, mode)
          action = 'remove'
          break
        case 'prepareBetaLicense':
          check(demo && !o.paused, 'Only available in an active sample.')
          prepareLicense(s, o, now)
          break
        case 'fundBeta': {
          const b = o.billing?.bills.find((b) => !b.voided)
          check(
            demo &&
              b &&
              !o.renewals?.some((p) => p.invoice === b.id) &&
              !b.failedAt &&
              !b.disputed &&
              !b.refunded,
            'Use Revenue for this invoice.',
          )
          localAction(o, { type: 'collect', id: b.id, confirm: true }, mode, now)
        }
      }
    }
  } else if (cmd) action = 'invite'
  if (cmd && cmd.type !== 'removeSeat' && !(cmd.type === 'setBeta' && !cmd.enabled))
    check(o.log.length <= 800 && JSON.stringify(s).length < 600000, 'Team capacity reached.')
  const status = betaEligibility(s, o, mode, now)
  const { bill } = status
  const seen = m?.betaSeen ?? prefs?.seen ?? []
  const messages = notices(s, o, m, now, status).map(({ key, title, text }) => ({
    title,
    text,
    read: seen.includes(key),
  }))
  const owner = !m
  const accepted = !!m?.joined && !o.paused
  const team = {
    id: o.id,
    name: o.name,
    scope: o.scope,
    role: m?.role ?? ('owner' as const),
    controlled: !!o.rollout,
    commerce: commerceView(s, o, m, mode, now, services),
    commercial: !!o.commerce || !!o.rollout?.intake,
    rollout: owner && o.rollout ? rolloutView(o, mode, now, services) : undefined,
    customerPayment:
      !o.commerce &&
      !o.rollout?.intake &&
      accepted &&
      m &&
      m.role === 'reader' &&
      o.rollout?.payer === m.id &&
      bill?.id === o.rollout.invoice &&
      !demo &&
      services.sandbox
        ? {
            started: !!o.billing?.bills.find((b) => b.id === bill.id)?.session,
            open: bill.state === 'Open',
          }
        : undefined,
    paused: o.paused,
    pending: !!m && !m.joined,
    expires: m && !m.joined ? m.expires : undefined,
    allowed: (owner || accepted) && status.allowed,
    messages,
    seats: demo
      ? o.members
          .filter(
            (x) => !x.removed && (!o.rollout || x.releasedAt) && (x.joined || x.expires > now),
          )
          .map((x) => ({ id: x.id, role: x.role }))
      : [],
    owner: owner
      ? {
          enabled: o.beta.enabled,
          ready: status.ready,
          checks: status.checks,
          provider,
          members: o.members
            .filter((x) => !x.removed)
            .map((x) => ({
              id: x.id,
              email: x.email,
              role: x.role,
              joined: x.joined,
              held: !!o.rollout && !x.releasedAt,
              expires: x.expires,
            })),
          canPrepare:
            demo &&
            !o.paused &&
            !o.grants.length &&
            !!sampleCase(s) &&
            status.checks[0].ok &&
            status.checks[1].ok,
          canFund: !o.commerce && demo && !o.paused && bill?.state === 'Open' && !bill.renewal,
          licenseEnd: status.licenseEnd,
        }
      : undefined,
    package:
      bill && (owner || (accepted && m.role === 'reader'))
        ? {
            plan: bill.plan,
            remaining: bill.remaining,
            uses: bill.uses,
            until: bill.until,
            stop: !!bill.stop,
            status: status.paymentState,
          }
        : undefined,
    renewal: !!o.renewals?.length && (owner || (accepted && o.renewals[0].reader === m.id)),
  }
  return { team, action, org: o }
}
export type BetaTeam = ReturnType<typeof betaSession>['team']
