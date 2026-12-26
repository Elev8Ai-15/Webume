import { betaEligibility } from './beta-eligibility.ts'
import type { Proposal } from './renewals.ts'
import type { FollowUp } from './retention.ts'
import { activation } from './activation.ts'
import { orgCases, author } from './contributions.ts'
import type { Enrollment } from './access.ts'
import { eligible, inspect, qualified, norm } from './licenses.ts'
export { eligible } from './licenses.ts'
import { pilotActions, pilotView, reportChange, type PilotReport } from './pilot.ts'
import { activeBill, permitted, royalty, left, stage, type Account } from './billing.ts'
import { marketActions, marketChange, marketView, type Listing, type Order } from './market.ts'
import { z } from 'zod'
import { check, findMatch, type Studio, type Ticket } from './studio.ts'
import type { Actor } from './store.ts'

const day = 86400000
const field = (max: number, min = 1) => z.string().trim().min(min).max(max)
const id = field(80)
const note = field(750, 8)
const minutes = z.number().finite().min(0).max(10000)
const confirm = z.literal(true)
export const action = z.discriminatedUnion('type', [
  ...marketActions,
  ...pilotActions,
  z.object({ type: z.literal('create'), name: field(90, 2) }).strict(),
  z.object({ type: z.literal('pause'), paused: z.boolean() }).strict(),
  z
    .object({
      type: z.literal('invite'),
      email: z.string().trim().toLowerCase().email().max(200),
      role: z.enum(['reviewer', 'reader']),
    })
    .strict(),
  z.object({ type: z.literal('join'), confirm }).strict(),
  z
    .object({
      type: z.literal('qualify'),
      id,
      scope: field(75),
      reference: field(180, 5),
      confirm,
    })
    .strict(),
  z.object({ type: z.literal('remove'), id }).strict(),
  z.object({ type: z.literal('request'), source: id, expert: id, confirm }).strict(),
  z.object({ type: z.literal('decide'), id, accept: z.boolean(), note, confirm }).strict(),
  z
    .object({
      type: z.literal('issue'),
      id,
      agreement: field(120, 3),
      days: z.number().int().min(1).max(365),
      limit: z.number().int().min(1).max(120),
      confirm,
    })
    .strict(),
  z.object({ type: z.literal('revoke'), id }).strict(),
  z
    .object({
      type: z.literal('test'),
      listing: id.optional(),
      guided: z.literal(true).optional(),
      ticket: field(48),
      model: field(75),
      query: field(1400, 6),
      baseline: field(700, 2),
      minutes,
      confirm,
    })
    .strict(),
  z.object({ type: z.literal('answer'), id, answer: field(700, 4), minutes }).strict(),
  z
    .object({
      type: z.literal('grade'),
      reply: note.optional(),
      id,
      accept: z.boolean(),
      usual: z.boolean(),
      note,
      confirm,
    })
    .strict(),
])
export type Action = z.infer<typeof action>
export const requestSchema = z
  .object({
    mode: z.enum(['personal', 'sample']),
    orgId: id.optional(),
    as: id.optional(),
    version: z.number().int().nonnegative().optional(),
    cmd: action.optional(),
  })
  .strict()
export type Member = {
  releasedAt?: number
  delivery?: import('./rollout.ts').Delivery
  betaAccepted?: number
  betaSeen?: string[]
  report?: PilotReport
  id: string
  email: string
  role: 'reviewer' | 'reader'
  expires: number
  joined?: number
  account?: string
  reservedFor?: string
  removed?: number
  qualification?: { scope: string; reference: string; until: number }
}
export type Grant = {
  marketplace?: boolean
  listing?: Listing
  id: string
  source: string
  revision: number
  expert: string
  requested: number
  decision?: { accept: boolean; note: string; at: number }
  license?: { agreement: string; until: number; limit: number; used: number; at: number }
  revoked?: number
}
type Trial = {
  listing?: string
  reply?: string
  id: string
  reader: string
  ticket: string
  model: string
  query: string
  baseline: string
  minutes: number
  at: number
  grant?: string
  bill?: string
  reason: string
  response?: { answer: string; minutes: number; at: number }
  score?: Ticket['score']
}
export type Organization = {
  commerce?: import('./commerce.ts').Commerce
  rollout?: import('./rollout.ts').Rollout
  beta?: { created: number; enabled: boolean; revision?: number; seen?: string[] }
  renewals?: Proposal[]
  followUps?: FollowUp[]
  enrollment?: Enrollment
  scope?: string
  billing?: Account
  orders?: Order[]
  id: string
  name: string
  paused: boolean
  members: Member[]
  grants: Grant[]
  runs: Trial[]
  log: { at: number; by: string; detail: string }[]
}
const uid = () => crypto.randomUUID()
const ticketKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export function newOrg(name: string, demo: boolean, now: number, seed = false): Organization {
  const id = seed ? 'harbor' : uid()
  const members: Member[] = demo
    ? [
        {
          id: 'expert',
          email: 'nia@example.org',
          account: 'demo-expert',
          role: 'reviewer',
          expires: now + 7 * day,
          joined: now,
          qualification: {
            scope: 'Atlas 40',
            reference: 'Sample qualification · AT-19',
            until: now + 90 * day,
          },
        },
        {
          id: 'reader',
          email: 'lee@example.org',
          account: 'demo-reader',
          role: 'reader',
          expires: now + 7 * day,
          joined: now,
        },
      ]
    : []
  return {
    id,
    name,
    members,
    paused: false,
    grants: [],
    runs: [],
    log: [
      {
        at: now,
        by: 'Owner',
        detail: demo ? 'Created sample team with Nia and Lee' : 'Created organization',
      },
    ],
  }
}
export function activeTicketGrant(s: Studio, o: Organization, r: Trial, now: number) {
  const g = o.grants.find((g) => g.id === r.grant)
  return g &&
    permitted(o, r.bill) &&
    inspect(s, o, g, now, true) === 'Active' &&
    o.members.some((x) => x.id === r.reader && !x.removed && x.joined)
    ? g
    : undefined
}
export function change(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  a: Action,
  user: Actor,
  now: number,
  mode: 'sample' | 'personal' = 'personal',
) {
  const log = (detail: string) => o.log.unshift({ by: m?.email ?? 'Owner', detail, at: now })
  let invalidate: string | undefined
  const admin = () => check(!m, 'Only the organization owner can do that.')
  if (m)
    check(
      !o.paused && !m.removed && (a.type === 'join' || !!m.joined),
      'This membership is not active.',
    )
  const getGrant = (id: string) => {
    const g = o.grants.find((g) => g.id === id)
    check(g, 'Unknown review.')
    return g
  }
  switch (a.type) {
    case 'shareReport':
    case 'withdrawReport':
    case 'receiveReport':
      log(reportChange(o, m, a, now))
      break
    case 'publishListing':
    case 'hideListing':
    case 'order':
    case 'resolveOrder':
    case 'cancelOrder':
      marketChange(s, o, m, a, mode, now, inspect)
      break
    case 'create':
      check(false, 'Create a new workspace first.')
      break
    case 'pause':
      admin()
      check(o.paused !== a.paused, 'Status already set.')
      o.paused = a.paused
      log(a.paused ? 'Paused member access' : 'Restored member access')
      break
    case 'invite':
      admin()
      check(
        !o.paused && o.members.length < 40 && o.members.filter((v) => !v.removed).length < 15,
        'Resume the team or check the membership limit.',
      )
      check(
        a.email !== user.email.toLowerCase() &&
          !o.enrollment?.reservations?.some((x) => x.expires > now && x.email === a.email) &&
          !o.enrollment?.applications.some(
            (x) => x.email === a.email && ['Pending', 'Approved'].includes(x.status),
          ) &&
          !o.members.some((v) => v.email === a.email && (!v.removed || v.role !== a.role)),
        'Use another account. Each member has one role.',
      )
      o.members.push({ id: uid(), email: a.email, role: a.role, expires: now + 7 * day })
      log('Invited ' + a.email + ' as ' + a.role)
      break
    case 'join':
      check(!o.rollout || m?.releasedAt, 'This invitation has not been released.')
      check(!o.beta || m?.betaAccepted, 'Review your invitation in Private beta first.')
      check(
        m &&
          (!m.reservedFor || m.reservedFor === user.userId) &&
          !m.joined &&
          m.expires > now &&
          m.email === user.email.toLowerCase(),
        'Invitation unavailable.',
      )
      check(
        !o.enrollment?.applications.some(
          (x) =>
            x.user === user.userId &&
            ['Pending', 'Approved'].includes(x.status) &&
            (x.role !== 'customer' || x.email !== m.email || m.role !== 'reader'),
        ) && !o.members.some((v) => v.account === user.userId && (!v.removed || v.role !== m.role)),
        'Use a separate account for each role.',
      )
      m.joined = now
      m.account = user.userId
      log('Joined as ' + m.role)
      break
    case 'qualify':
    case 'remove': {
      admin()
      const v = o.members.find((v) => v.id === a.id && !v.removed)
      check(v, 'Choose a current member.')
      if (a.type === 'remove') {
        v.removed = now
        const admission = o.enrollment?.applications.find((x) => x.member === v.id)
        if (admission) {
          admission.status = 'Revoked'
          admission.decided = now
        }
        delete v.report
        log('Removed ' + v.email)
      } else {
        check(v.joined && v.role === 'reviewer', 'Choose a reviewer who has joined.')
        check(
          !v.qualification || norm(v.qualification.scope) === norm(a.scope),
          'Renew the same scope. Assign a different reviewer for another scope.',
        )
        v.qualification = { scope: a.scope, reference: a.reference, until: now + 90 * day }
        log('Checked ' + v.email + ' for ' + a.scope + ' · ' + a.reference)
      }
      break
    }
    case 'request': {
      admin()
      const c = orgCases(s, o).find((c) => c.id === a.source)
      const expert = o.members.find((v) => v.id === a.expert)
      check(!o.paused && c && eligible(c), 'Choose an available, consented case.')
      check(
        expert &&
          qualified(expert, c.model, now) &&
          (!author(o, c.id) || author(o, c.id)?.user !== expert.account),
        'Select a reviewer qualified for this exact scope.',
      )
      check(
        !o.grants.some(
          (g) =>
            g.source === c.id &&
            !g.revoked &&
            !['Expired', 'Returned', 'Limit reached'].includes(inspect(s, o, g, now)),
        ),
        'This revision already has an open review or license.',
      )
      o.grants.unshift({
        id: uid(),
        source: c.id,
        revision: c.version,
        expert: expert.id,
        requested: now,
      })
      log('Assigned ' + c.title + ' v' + c.version + ' to ' + expert.email)
      break
    }
    case 'decide': {
      const g = getGrant(a.id)
      check(
        m?.id === g.expert && inspect(s, o, g, now) === 'Awaiting review',
        'This review is unavailable.',
      )
      const c = orgCases(s, o).find((c) => c.id === g.source)!
      g.decision = { accept: a.accept, note: a.note, at: now }
      if (c.status === 'In review') {
        c.status = a.accept ? 'Approved' : 'Returned'
        c.reviewer = m.email
        c.note = a.note
        c.at = now
        invalidate = c.id
      }
      log((a.accept ? 'Approved ' : 'Returned ') + c.title + ' v' + g.revision)
      break
    }
    case 'issue': {
      admin()
      const g = getGrant(a.id)
      check(
        inspect(s, o, g, now) === 'Ready to license',
        'An active, independent approval is required.',
      )
      g.license = {
        agreement: a.agreement,
        until: now + a.days * day,
        at: now,
        limit: a.limit,
        used: 0,
      }
      log('Activated ' + a.agreement + ' · ' + a.limit + ' uses · ' + a.days + ' days')
      break
    }
    case 'revoke': {
      admin()
      const g = getGrant(a.id)
      check(!g.revoked, 'Already revoked.')
      g.revoked = now
      log(
        'Revoked ' +
          (g.license?.agreement ?? 'review') +
          ' · ' +
          orgCases(s, o).find((c) => c.id === g.source)?.title,
      )
      break
    }
    case 'test': {
      check(m?.role === 'reader', 'A reader account is required.')
      if (a.guided) {
        const guide = activation(s, o, m, now, mode === 'sample')
        check(
          !a.listing &&
            guide?.step === 'test' &&
            guide.scope &&
            norm(a.model) === norm(guide.scope),
          'Refresh the first match guide before starting this ticket.',
        )
      }
      check(
        ticketKey(a.ticket) && !o.runs.some((r) => ticketKey(r.ticket) === ticketKey(a.ticket)),
        'Use a new ticket reference.',
      )
      if (o.beta) {
        check(
          m.betaAccepted && betaEligibility(s, o, mode, now).allowed,
          'New matches are locked. Review the current beta checks with the owner.',
        )
        check(o.scope && norm(a.model) === norm(o.scope), 'Use the agreed beta scope.')
      }
      const bill = activeBill(o, now)
      const pool = o.grants.filter(
        (g) =>
          inspect(s, o, g, now) === 'Active' &&
          (!o.commerce || (!g.marketplace && !author(o, g.source))) &&
          (!author(o, g.source) || !!bill) &&
          (!a.listing || g.listing?.id === a.listing) &&
          (!g.marketplace || (!!bill && !!g.listing)) &&
          norm(orgCases(s, o).find((c) => c.id === g.source)!.model) === norm(a.model),
      )
      if (a.listing)
        check(
          bill && pool.length === 1,
          'The selected listing needs a current license and funded package.',
        )
      const hit = findMatch(
        orgCases(s, o).filter((c) => pool.some((g) => g.source === c.id)),
        a.model,
        a.query,
      )
      const g = pool.find((g) => g.source === hit.match)
      if (g?.license) g.license.used++
      o.runs.unshift({
        id: uid(),
        listing: a.listing,
        reader: m.id,
        at: now,
        ticket: a.ticket,
        model: a.model,
        query: a.query,
        baseline: a.baseline,
        minutes: a.minutes,
        reason: hit.reason,
        grant: g?.id,
        bill: g ? bill?.id : undefined,
      })
      log((g ? 'Disclosed one clue' : 'No supported match') + ' · ' + a.ticket)
      break
    }
    case 'answer':
    case 'grade': {
      const r = o.runs.find((r) => r.id === a.id)
      check(r?.grant && !r.score, 'This ticket is closed or unavailable.')
      const g = activeTicketGrant(s, o, r, now)
      check(g, 'Ticket access ended.')
      if (a.type === 'answer') {
        check(
          m && m.id === r.reader && !r.response,
          'Only the assigned reader can lock an answer once.',
        )
        r.response = { answer: a.answer, minutes: a.minutes, at: now }
        log('Locked answer · ' + r.ticket)
      } else {
        check(
          m && m.id === g.expert && m.id !== r.reader && r.response,
          'Only the assigned reviewer can grade a locked answer.',
        )
        const buyer = 'Org-' + o.id.replaceAll('-', '')
        check(
          !s.tickets.some(
            (t) =>
              ticketKey(t.buyer) === ticketKey(buyer) &&
              ticketKey(t.ticket) === ticketKey(r.ticket),
          ),
          'Ticket already in the ledger.',
        )
        if (r.listing) {
          check(a.reply, 'Write a redacted reply for the reader.')
          r.reply = a.reply
        }
        r.score = {
          accept: a.accept,
          usual: a.usual,
          note: a.note,
          minutes: r.response.minutes,
          at: now,
          reviewer: m.email,
        }
        const by = author(o, g.source)
        check(
          !by || (r.bill && by.status === 'Approved' && by.user !== m.account && by.vault),
          'A funded independent review is required.',
        )
        const ledger = by?.vault ?? s
        ledger.tickets.unshift({
          id: r.id,
          buyer,
          ticket: r.ticket,
          model: r.model,
          query: r.query,
          baseline: r.baseline,
          minutes: r.minutes,
          at: r.at,
          match: g.source,
          reason: r.reason,
          score: r.score,
        })
        if (a.accept)
          ledger.credits.unshift({ id: r.id, source: g.source, at: now, cents: royalty })
        log(
          (a.accept ? 'Confirmed · $25 simulated credit' : 'Declined · no credit') +
            ' · ' +
            r.ticket,
        )
      }
      break
    }
  }
  if (
    a.type === 'withdrawReport' ||
    a.type === 'hideListing' ||
    a.type === 'revoke' ||
    a.type === 'remove' ||
    (a.type === 'pause' && a.paused)
  )
    return invalidate
  check(
    s.tickets.length <= 120 &&
      o.runs.length <= 120 &&
      o.grants.length <= 100 &&
      o.log.length <= 800 &&
      JSON.stringify(s).length < 600000,
    'Pilot capacity reached. Export your workspace.',
  )
  return invalidate
}

export function project(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  now: number,
  demo = false,
) {
  const owner = !m,
    ready = !!m?.joined && !o.paused
  const grants = o.grants.flatMap((g) => {
    const status = inspect(s, o, g, now)
    const c = orgCases(s, o).find((c) => c.id === g.source)!
    const mine =
      ready &&
      m?.id === g.expert &&
      ['Awaiting review', 'Ready to license', 'Active', 'Limit reached'].includes(status)
    if (!owner && !mine) return []
    const facts =
      mine && status === 'Awaiting review'
        ? {
            symptom: c.symptom,
            clue: c.clue,
            cause: c.cause,
            evidence: c.evidence,
            limits: c.limits,
          }
        : undefined
    return [
      {
        id: g.id,
        source: g.source,
        contributed: !!author(o, g.source),
        title: c.title,
        model: c.model,
        revision: g.revision,
        status,
        decision: g.decision,
        listing: owner ? g.listing : undefined,
        license: owner ? g.license : undefined,
        expert: owner ? o.members.find((v) => v.id === g.expert)?.email : undefined,
        facts,
      },
    ]
  })
  const runs = o.runs.flatMap((r) => {
    const g = o.grants.find((g) => g.id === r.grant)
    const open = !!activeTicketGrant(s, o, r, now)
    const reader = ready && r.reader === m?.id
    const grader = ready && open && g?.expert === m?.id && !!r.response && !r.score
    if (!owner && !reader && !grader) return []
    const status = r.score
      ? r.score.accept
        ? 'Confirmed'
        : 'Declined'
      : !g
        ? 'No match'
        : !open
          ? 'Access ended'
          : r.response
            ? 'Awaiting grade'
            : 'Answer needed'
    const c = orgCases(s, o).find((c) => c.id === g?.source)
    return [
      {
        id: r.id,
        ticket: r.ticket,
        listing: r.listing,
        sampleReviewer: demo && reader && open && r.response && !r.score ? g?.expert : undefined,
        reply: owner || (reader && open) ? r.reply : undefined,
        at: r.at,
        status,
        model: r.model,
        query: r.query,
        baseline: r.baseline,
        minutes: r.minutes,
        response: r.response,
        note: owner ? r.score?.note : undefined,
        reason: !g ? r.reason : undefined,
        hint: reader && open && c && !r.response ? { clue: c.clue, limits: c.limits } : undefined,
        comparison:
          grader && c ? { cause: c.cause, evidence: c.evidence, limits: c.limits } : undefined,
      },
    ]
  })
  const sources = owner
    ? orgCases(s, o)
        .filter(eligible)
        .filter(
          (c) =>
            !grants.some(
              (g) =>
                g.source === c.id &&
                !['Expired', 'Revoked', 'Returned', 'Limit reached'].includes(g.status),
            ),
        )
        .map((c) => ({
          id: c.id,
          model: c.model,
          title: c.title,
          contributed: !!author(o, c.id),
          revision: c.version,
          experts: o.members
            .filter((v) => qualified(v, c.model, now))
            .map((v) => ({ id: v.id, email: v.email })),
        }))
    : []
  const plan = (o.commerce?.terms ?? o.billing?.bills)?.find((b) => !b.voided)
  const usage =
    plan && (owner || ready)
      ? {
          uses: plan.uses,
          remaining: left(o, plan),
          until: plan.until,
          state: stage(plan, o, now),
        }
      : undefined
  const beta = o.beta
    ? {
        allowed:
          (owner || ready) && betaEligibility(s, o, demo ? 'sample' : 'personal', now).allowed,
      }
    : undefined
  const market = marketView(s, o, m, now, inspect)
  if (o.commerce || (beta && !beta.allowed)) market.funded = false
  return {
    beta,
    usage,
    renewal: !!(o.renewals?.length && (owner || (ready && m?.id === o.renewals[0].reader))),
    guide: activation(s, o, m, now, demo),
    ...pilotView(o, m, now),
    market,
    id: o.id,
    name: o.name,
    role: m?.role ?? ('owner' as const),
    paused: o.paused,
    pending: !!m && !m.joined,
    expires: m && !m.joined ? m.expires : undefined,
    members: owner
      ? o.members.map((v) => ({
          id: v.id,
          email: v.email,
          role: v.role,
          status: v.removed
            ? 'Removed'
            : v.joined
              ? 'Joined'
              : v.expires <= now
                ? 'Expired'
                : 'Invited',
          expires: v.expires,
          qualification: v.qualification,
          valid: !!v.qualification && v.qualification.until > now,
        }))
      : [],
    scope: ready ? m?.qualification?.scope : undefined,
    validUntil: ready ? m?.qualification?.until : undefined,
    sources,
    grants,
    runs,
    log: owner ? o.log : [],
  }
}
