import { contribution, submitCase, retireCases, releaseView, type Vault } from './contributions.ts'
import { z } from 'zod'
import { change, type Organization } from './partners.ts'
import { check, type Studio } from './studio.ts'
import type { Actor } from './store.ts'
import type { RecipientCheck } from './operations.ts'

const uid = () => crypto.randomUUID()
const id = z.string().uuid()
const confirm = z.literal(true)
const field = (min: number, max: number) => z.string().trim().min(min).max(max)
const role = z.enum(['customer', 'contributor'])
export const enrollmentRequest = z
  .object({
    mode: z.enum(['personal', 'sample']),
    orgId: field(1, 80).optional(),
    as: role.optional(),
    code: id.optional(),
    entry: id.optional(),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .discriminatedUnion('type', [
        z.object({ type: z.literal('showcase'), confirm }).strict(),
        z
          .object({
            type: z.literal('reserve'),
            email: z.string().trim().email().toLowerCase().max(200),
            role,
            confirm,
          })
          .strict(),
        z.object({ type: z.literal('cancelSeat'), id, confirm }).strict(),
        z.object({ type: z.literal('open'), confirm }).strict(),
        z.object({ type: z.literal('close'), confirm }).strict(),
        z
          .object({
            type: z.literal('apply'),
            role,
            name: field(2, 70),
            focus: field(5, 180),
            confirm,
          })
          .strict(),
        z
          .object({
            type: z.literal('decide'),
            id,
            approve: z.boolean(),
            note: field(4, 250),
            confirm,
          })
          .strict(),
        z.object({ type: z.literal('revoke'), id, confirm }).strict(),
        z.object({ type: z.literal('withdraw'), confirm }).strict(),
        z
          .object({
            type: z.literal('contribute'),
            data: contribution,
            consent: z.literal(true),
            confirm,
          })
          .strict(),
        z.object({ type: z.literal('retire'), confirm }).strict(),
        z.object({ type: z.literal('activate'), confirm }).strict(),
        z
          .object({
            type: z.literal('pitch'),
            title: field(5, 90),
            summary: field(20, 500),
            confirm,
          })
          .strict(),
        z
          .object({
            type: z.literal('review'),
            id,
            accept: z.boolean(),
            note: field(4, 250),
            confirm,
          })
          .strict(),
        z.object({ type: z.enum(['connect', 'link', 'verify', 'probe']), confirm }).strict(),
      ])
      .optional(),
  })
  .strict()
export type AccessRequest = z.infer<typeof enrollmentRequest>
export type Action = NonNullable<AccessRequest['cmd']>
type Role = z.infer<typeof role>
export type Application = {
  id: string
  user: string
  email: string
  name: string
  focus: string
  role: Role
  at: number
  status: 'Pending' | 'Approved' | 'Declined' | 'Revoked' | 'Withdrawn'
  decision?: string
  decided?: number
  member?: string
  pitch?: {
    title: string
    summary: string
    at: number
    state: 'Submitted' | 'Changes requested' | 'Accepted'
    note?: string
  }
  vault?: Vault
  destination?: string
  verification?: RecipientCheck
}
type Reservation = { code: string; email: string; role: Role; expires: number }
export type Enrollment = {
  reservations?: Reservation[]
  gate?: { code: string; expires: number }
  applications: Application[]
  probe?: number
}
export function reservedSeats(o: Organization, now: number) {
  return o.enrollment?.reservations?.filter((x) => x.expires > now) ?? []
}
export function sampleApplicant(as: Role): Actor {
  return { userId: 'sample-' + as, email: as + '@example.org', fullName: null }
}
function effective(o: Organization, a: Application) {
  return a.member &&
    !o.members.some((m) => m.id === a.member && m.joined && !m.removed && m.account === a.user) &&
    a.status === 'Approved'
    ? 'Revoked'
    : a.status
}
export function applicantFor(o: Organization, user: Actor) {
  return o.enrollment?.applications.find(
    (a) => a.user === user.userId && a.email === user.email.toLowerCase(),
  )
}
export function requireContributor(o: Organization, user: Actor) {
  const a = applicantFor(o, user)
  check(
    !o.paused && a?.status === 'Approved' && a.role === 'contributor',
    'An active contributor profile is required.',
  )
  return a
}

export function accessChange(
  s: Studio,
  o: Organization,
  visitor: Actor | undefined,
  cmd: Action,
  now: number,
  demo: boolean,
) {
  check(!o.beta, 'Use named invitations in Private beta for this organization.')
  const e = (o.enrollment ??= { applications: [] })
  const log = (detail: string) => o.log.unshift({ by: visitor?.email ?? 'Owner', detail, at: now })
  const byId = (id: string) => {
    const row = e.applications.find((a) => a.id === id)
    check(row, 'Request unavailable.')
    return row
  }
  const remove = (a: Application, status: 'Revoked' | 'Withdrawn') => {
    if (a.member && o.members.some((m) => m.id === a.member && !m.removed))
      change(
        s,
        o,
        undefined,
        { type: 'remove', id: a.member },
        { userId: '', email: '', fullName: null },
        now,
      )
    a.status = status
    a.decided = now
    retireCases(a, now)
    delete a.pitch
    delete a.verification
    if (status === 'Withdrawn') {
      a.focus = ''
      a.name = 'Withdrawn applicant'
      delete a.decision
    }
    log(status + ' · ' + a.role + ' · ' + a.email)
  }
  check(
    !o.paused || ['close', 'revoke', 'withdraw', 'retire', 'cancelSeat'].includes(cmd.type),
    'This organization is paused.',
  )
  if (!visitor) {
    switch (cmd.type) {
      case 'reserve': {
        check(
          !e.gate || e.gate.expires <= now,
          'Close general registration before reserving places.',
        )
        const seats = reservedSeats(o, now)
        check(
          !demo || cmd.email === sampleApplicant(cmd.role).email,
          'Use the sample account for this role.',
        )
        check(
          !seats.some((x) => x.email === cmd.email) &&
            !e.applications.some((x) => x.email === cmd.email) &&
            !o.members.some((x) => x.email === cmd.email),
          'This email already has a reservation, application or team role.',
        )
        check(
          e.applications.length + seats.length < 40,
          'This pilot has reached its registration limit.',
        )
        delete e.gate
        e.reservations = [
          { code: uid(), email: cmd.email, role: cmd.role, expires: now + 7 * 86400000 },
          ...seats,
        ]
        log('Reserved a named ' + cmd.role + ' link for seven days')
        return
      }
      case 'cancelSeat': {
        check(
          e.reservations?.some((x) => x.code === cmd.id),
          'This reservation is no longer available.',
        )
        e.reservations = reservedSeats(o, now).filter((x) => x.code !== cmd.id)
        log('Cancelled a named registration link')
        return
      }
      case 'open':
        check(
          !reservedSeats(o, now).length,
          'Cancel outstanding named links before opening general registration.',
        )
        delete e.reservations
        e.gate = { code: uid(), expires: now + 7 * 86400000 }
        log('Opened registration for seven days')
        return
      case 'close':
        check(e.gate, 'Registration is already closed.')
        delete e.gate
        log('Closed registration')
        return
      case 'decide': {
        const a = byId(cmd.id)
        check(a.status === 'Pending', 'This request has already been reviewed.')
        a.status = cmd.approve ? 'Approved' : 'Declined'
        a.decision = cmd.note
        a.decided = now
        log(a.status + ' · ' + a.role + ' · ' + a.email)
        return
      }
      case 'review': {
        const a = byId(cmd.id)
        check(
          a.role === 'contributor' && a.status === 'Approved' && a.pitch?.state === 'Submitted',
          'Choose a submitted outline.',
        )
        a.pitch.state = cmd.accept ? 'Accepted' : 'Changes requested'
        a.pitch.note = cmd.note
        log(a.pitch.state + ' · outline from ' + a.email)
        return
      }
      case 'revoke': {
        const a = byId(cmd.id)
        check(effective(o, a) === 'Approved', 'Choose an approved participant.')
        remove(a, 'Revoked')
        return
      }
      case 'probe':
        check(demo, 'Use the sandbox connection.')
        e.probe = now
        log('Simulated Stripe connection check')
        return
      default:
        check(false, 'Open the participant view for this action.')
    }
  }
  const a = applicantFor(o, visitor)
  if (cmd.type === 'apply') {
    const email = visitor.email.toLowerCase()
    const seat = reservedSeats(o, now).find((x) => x.email === email)
    check(
      (seat && seat.role === cmd.role) ||
        (e.gate && e.gate.expires > now && !reservedSeats(o, now).length),
      'Registration is closed for this account or role.',
    )
    check(
      !demo || sampleApplicant(cmd.role).userId === visitor.userId,
      'Use the matching sample role.',
    )
    check(
      !e.applications.some((x) => x.user === visitor.userId || x.email === email),
      'A request already exists for this account.',
    )
    check(
      !o.members.some((m) => m.email === email || m.account === visitor.userId),
      'An organization role already exists for this account. Open Organizations.',
    )
    check(e.applications.length < 40, 'This pilot has reached its registration limit.')
    if (seat) e.reservations = reservedSeats(o, now).filter((x) => x.code !== seat.code)
    e.applications.unshift({
      id: uid(),
      email,
      user: visitor.userId,
      name: cmd.name,
      role: cmd.role,
      focus: cmd.focus,
      at: now,
      status: 'Pending',
    })
    log('Requested ' + cmd.role + ' access')
    return
  }
  check(a, 'Apply first.')
  if (cmd.type === 'withdraw') {
    check(a.status !== 'Withdrawn', 'Already withdrawn.')
    remove(a, 'Withdrawn')
    return
  }
  check(effective(o, a) === 'Approved', 'Approval is required.')
  if (cmd.type === 'activate') {
    check(a.role === 'customer' && !a.member, 'Customer access is unavailable or already active.')
    check(
      !o.members.some((m) => m.email === a.email || m.account === a.user),
      'This account already has an organization role.',
    )
    check(
      o.members.length < 40 && o.members.filter((m) => !m.removed).length < 15,
      'This team has reached its membership limit.',
    )
    const m = {
      id: uid(),
      email: a.email,
      role: 'reader' as const,
      expires: now + 7 * 86400000,
    }
    o.members.push(m)
    change(s, o, m, { type: 'join', confirm: true }, visitor, now, demo ? 'sample' : 'personal')
    a.member = m.id
    return
  }
  if (cmd.type === 'retire') {
    check(a.role === 'contributor' && a.vault?.revisions[0]?.consent, 'No active contribution.')
    retireCases(a, now)
    log('Retired a contribution and ended access')
    return
  }
  requireContributor(o, visitor)
  if (cmd.type === 'contribute') {
    submitCase(a, cmd.data, now)
    log('Submitted contribution for independent review · v' + a.vault!.revisions.length)
    return
  }
  if (cmd.type === 'pitch') {
    check(!a.pitch || a.pitch.state === 'Changes requested', 'The current outline is locked.')
    a.pitch = { title: cmd.title, summary: cmd.summary, at: now, state: 'Submitted' }
    log('Submitted a contributor outline')
    return
  }
  check(demo && cmd.type === 'verify', 'This action is unavailable.')
  a.verification = {
    at: now,
    details: true,
    transfers: true,
    payouts: true,
    requirements: true,
  }
  log('Simulated contributor checks')
}

export function accessView(o: Organization, visitor: Actor | undefined, now: number) {
  const e = o.enrollment
  const gate = e?.gate
  const open = !!gate && gate.expires > now && !o.paused
  const common = { id: o.id, name: o.name, paused: o.paused, open, beta: !!o.beta }
  const project = (a: Application) => ({
    id: a.id,
    name: a.name,
    email: a.email,
    role: a.role,
    focus: a.focus,
    at: a.at,
    status: effective(o, a),
    decision: a.decision,
    decided: a.decided,
    member: effective(o, a) === 'Approved' ? a.member : undefined,
    pitch: a.pitch,
    release: releaseView(o, a),
    linked: !!a.destination,
    verification: a.verification,
  })
  if (visitor) {
    const a = applicantFor(o, visitor)
    const seat = reservedSeats(o, now).find((x) => x.email === visitor.email.toLowerCase())
    return {
      ...common,
      open: open || !!(seat && !o.paused),
      reservedRole: seat?.role,
      kind: 'applicant' as const,
      email: visitor.email,
      application: a ? project(a) : undefined,
    }
  }
  return {
    ...common,
    kind: 'admin' as const,
    seats: reservedSeats(o, now),
    gate,
    probe: e?.probe,
    rows: e?.applications.map(project) ?? [],
  }
}
export type AccessView = ReturnType<typeof accessView>
