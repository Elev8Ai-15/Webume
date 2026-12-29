import { z } from 'zod'
import { check, type Mode } from './studio.ts'
import type { Member, Organization } from './partners.ts'
import { day } from './billing.ts'

const member = z.string().uuid()
const confirm = z.literal(true)
export const rolloutCommands = [
  z.object({ type: z.literal('release'), member, confirm }).strict(),
  z.object({ type: z.literal('hold'), member, confirm }).strict(),
  z.object({ type: z.literal('assignPayer'), member, confirm }).strict(),
  z.object({ type: z.literal('sendInvite'), member, confirm }).strict(),
  z.object({ type: z.literal('simulateFailure'), member, confirm }).strict(),
  z.object({ type: z.literal('checkDelivery'), member }).strict(),
  z.object({ type: z.literal('checkPrices') }).strict(),
  z.object({ type: z.literal('checkoutBeta'), confirm }).strict(),
  z.object({ type: z.literal('syncBeta') }).strict(),
] as const
type Command = z.infer<(typeof rolloutCommands)[number]>
export type Delivery = {
  status: 'Sending' | 'Unconfirmed' | 'Accepted' | 'Delivered' | 'Delayed' | 'Rejected'
  first: number
  at: number
  attempts: number
  remote?: string
  failedCheck?: boolean
  // Only the initial origin and sender may be retried under this idempotency key.
  origin?: string
  sender?: string
}
export type Rollout = {
  intake?: true
  payer: string
  invoice: string
  sender?: { ok: boolean; at: number; source: string }
  probe?: { at: number; account: boolean; pilot: boolean; team: boolean; configuration: string }
}
export type ServiceState = {
  payments?: import('./commerce.ts').Readiness
  mail: boolean
  sandbox: boolean
  catalog: boolean
  configuration: string
  recipients: string[]
}
export const disconnected: ServiceState = {
  mail: false,
  sandbox: false,
  catalog: false,
  configuration: '',
  recipients: [],
}

export function findSeat(o: Organization, id: string) {
  const m = o.members.find((m) => m.id === id && !m.removed)
  check(o.rollout && o.beta && !o.paused && m, 'Choose an active rollout seat.')
  return m
}
export function pendingSeat(o: Organization, id: string, now: number) {
  const m = findSeat(o, id)
  check(
    m.releasedAt && !m.joined && m.expires > now,
    'Only a released, unexpired invitation may be sent.',
  )
  return m
}
export function mayAttempt(d: Delivery | undefined, now: number) {
  return (
    !d ||
    (!d.remote &&
      ['Sending', 'Unconfirmed'].includes(d.status) &&
      d.attempts < 3 &&
      now >= d.at + 60000 &&
      now < d.first + 23 * 60 * 60000)
  )
}
export function controlSeat(o: Organization, cmd: Command, mode: Mode, now: number) {
  const r = o.rollout
  check(r && o.beta && !o.paused, 'Choose an active controlled team.')
  const log = (detail: string) => o.log.unshift({ by: 'Owner', at: now, detail })
  if (cmd.type === 'checkPrices') {
    check(mode === 'sample', 'Run provider checks on the server.')
    r.probe = { at: now, account: true, pilot: true, team: true, configuration: 'sample' }
    log('Simulated payment checks')
    return
  }
  check('member' in cmd, 'Choose a seat.')
  const m = findSeat(o, cmd.member)
  if (cmd.type === 'assignPayer') {
    const bill = o.billing?.bills.find((b) => b.id === r.invoice)
    check(
      !r.intake &&
        m.role === 'reader' &&
        m.joined &&
        r.payer !== m.id &&
        bill &&
        !bill.paid &&
        !bill.voided &&
        !bill.session,
      'Only a joined reader can be assigned before checkout starts.',
    )
    r.payer = m.id
    log('Assigned test checkout to ' + m.email)
    return
  }
  if (cmd.type === 'release') {
    check(
      !m.joined && !m.releasedAt && m.expires > now,
      'Replace an expired seat or select a held invitation.',
    )
    m.releasedAt = now
    log('Released invitation for ' + m.email)
    return
  }
  if (cmd.type === 'hold') {
    check(!m.joined && m.releasedAt, 'Only an outstanding invitation can be held.')
    delete m.releasedAt
    log('Held invitation for ' + m.email)
    return
  }
  check(mode === 'sample', 'Email operations require the delivery service.')
  const d = m.delivery
  if (cmd.type === 'checkDelivery') {
    check(d && d.status === 'Accepted', 'Simulate sending first.')
    d.status = 'Delivered'
    d.at = now
  } else {
    pendingSeat(o, m.id, now)
    check(!d || (d.status === 'Unconfirmed' && d.attempts < 3), 'Already processed.')
    m.delivery = {
      status: cmd.type === 'simulateFailure' ? 'Unconfirmed' : 'Accepted',
      at: now,
      first: d?.first ?? now,
      attempts: (d?.attempts ?? 0) + 1,
    }
  }
  log('Simulated email · ' + m.delivery!.status + ' · ' + m.role)
}

export function inviteText(o: Organization, m: Member, origin: string) {
  return [
    'You have been invited to join a private Webume team as a ' + m.role + '.',
    'Sign in with the invited account to see the team and decide whether to join.',
    origin + '/welcome?org=' + encodeURIComponent(o.id),
    'This invitation expires ' +
      new Date(m.expires).toISOString().slice(0, 10) +
      ' UTC. The link does not grant site access.',
    'If you were not expecting this invitation, you can ignore it.',
  ].join('\n\n')
}

export function senderReady(o: Organization, services: ServiceState, now: number) {
  const source = services.payments?.sender
  const verified = o.rollout?.sender
  if (!o.commerce && !o.rollout?.intake && !services.payments?.requireSender) return true
  return !!(
    source &&
    verified?.ok &&
    verified.source === source &&
    verified.at <= now &&
    verified.at > now - day
  )
}
export function rolloutView(o: Organization, mode: Mode, now: number, services: ServiceState) {
  const demo = mode === 'sample'
  const r = o.rollout!
  const bill = o.billing?.bills.find((b) => b.id === r.invoice)
  const probe = r.probe
  const current =
    probe &&
    probe.configuration === (demo ? 'sample' : services.configuration) &&
    now >= probe.at &&
    probe.at > now - day
      ? probe
      : undefined
  const seats = o.members
    .filter((m) => !m.removed)
    .map((m) => {
      const d = m.delivery
      const pending = !m.joined && m.expires > now
      const available = demo || (services.mail && services.recipients.includes(m.email))
      const ready = demo || senderReady(o, services, now)
      const canRetry = demo
        ? !d || (d.status === 'Unconfirmed' && d.attempts < 3)
        : mayAttempt(d, now)
      return {
        id: m.id,
        role: m.role,
        email: m.email,
        expires: m.expires,
        state: m.joined ? 'Joined' : !pending ? 'Expired' : m.releasedAt ? 'Released' : 'Held',
        payer: m.id === r.payer,
        assignable:
          !r.intake &&
          !o.paused &&
          !!m.joined &&
          m.role === 'reader' &&
          r.payer !== m.id &&
          !!bill &&
          !bill.voided &&
          !bill.paid &&
          !bill.session,
        delivery: d?.status,
        attempts: d?.attempts ?? 0,
        checked: d?.at,
        failedCheck: d?.failedCheck,
        available,
        send: !o.paused && available && ready && pending && !!m.releasedAt && canRetry,
        refresh:
          !o.paused &&
          !!d &&
          (demo ? d.status === 'Accepted' : available && !!d.remote && d.status !== 'Rejected'),
        attention:
          !m.joined &&
          (!pending ||
            (!!m.releasedAt &&
              !!d &&
              (['Unconfirmed', 'Delayed', 'Rejected'].includes(d.status) ||
                !!d.failedCheck ||
                (d.status === 'Sending' && d.at + 60000 <= now)))),
      }
    })
  return {
    seats,
    mail: demo || (services.mail && senderReady(o, services, now)),
    sandbox: demo || services.sandbox,
    catalog: demo || services.catalog,
    checked: probe?.at,
    stale: !!probe && !current,
    account: current?.account,
    pilot: current?.pilot,
    team: current?.team,
    activity: o.log.slice(0, 8).map((e) => ({ at: e.at, detail: e.detail })),
  }
}
