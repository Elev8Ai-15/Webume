import { author, orgCases } from './contributions.ts'
import { activeRequests, waitingRequests } from './pilot.ts'
import { inspect, norm } from './licenses.ts'
import type { Bill } from './billing.ts'
import type { Organization } from './partners.ts'
import type { Studio } from './studio.ts'

export type RecipientCheck = {
  at: number
  details: boolean
  transfers: boolean
  payouts: boolean
  requirements: boolean
}
export const ready = (r: RecipientCheck) => r.details && r.transfers && r.payouts && r.requirements

// Compare both halves of the attribution ledger before allowing a transfer.
export function ledgerIssues(s: Studio, o: Organization, amount: number) {
  const issues = new Set<string>()
  for (const r of o.runs) {
    if (
      !r.bill ||
      (o.commerce?.terms.some((t) => t.id === r.bill) &&
        !o.billing?.bills.some((t) => t.id === r.bill))
    )
      continue

    const bill = o.billing?.bills.find((b) => b.id === r.bill)
    const g = o.grants.find((g) => g.id === r.grant)
    const by = author(o, g?.source)
    const ledger = by?.vault ?? s
    const credits = ledger.credits.filter((c) => c.id === r.id)
    if (by && s.credits.some((c) => c.id === r.id))
      issues.add('Contributor and owner both credited')
    if (!bill?.paid || !g || bill.voided) issues.add('Unfunded comparison')
    if (!r.score?.accept) {
      if (credits.length) issues.add('Unconfirmed credit')
      continue
    }
    const t = ledger.tickets.find((t) => t.id === r.id)
    if (
      !t?.score?.accept ||
      t.match !== g?.source ||
      credits.length !== 1 ||
      credits[0].source !== g?.source ||
      credits[0].cents !== amount
    )
      issues.add('Credit and review disagree')
  }
  const runs = new Set<string>(),
    refs = new Set<string>(),
    charges = new Set<string>()
  for (const d of o.billing?.distributions ?? []) {
    if (d.failedAt) issues.add('Test transfer needs reconciliation')
    const r = o.runs.find((r) => r.id === d.run)
    if (
      !r?.score?.accept ||
      r.bill !== d.bill ||
      d.cents !== amount ||
      !d.ref ||
      refs.has(d.ref) ||
      runs.has(d.run)
    )
      issues.add('Unexpected or duplicate distribution')
    refs.add(d.ref)
    runs.add(d.run)
  }
  const sessions = new Set<string>()
  for (const b of o.billing?.bills ?? []) {
    if (b.session && sessions.has(b.session)) issues.add('Repeated checkout session')
    if (b.session) sessions.add(b.session)
    if (b.charge && charges.has(b.charge)) issues.add('Repeated charge')
    if (b.charge) charges.add(b.charge)
    if (b.refunded > b.cents || b.uses < o.runs.filter((r) => r.bill === b.id).length)
      issues.add('Invoice or use limit mismatch')
  }
  return [...issues]
}

// A failed check can be retried after 15 minutes. Never infer a payment from elapsed time.
export function nextCheck(b: Bill) {
  if (b.voided || (!b.session && !b.paid)) return undefined
  if (b.failedAt) return b.failedAt + 15 * 60000
  if (!b.checked) return 0
  const next = b.checked + (b.paid ? 360 : 15) * 60000
  return b.plan === 'team' && b.until && b.until > b.checked ? Math.min(b.until, next) : next
}
export function checks(o: Organization, now: number, force = false) {
  return (o.billing?.bills ?? [])
    .filter((b) => {
      const at = nextCheck(b)
      return at !== undefined && (force || at <= now)
    })
    .sort((a, b) => (a.failedAt ?? a.checked ?? 0) - (b.failedAt ?? b.checked ?? 0))
}

export function setup(s: Studio, o: Organization, now: number) {
  const members = o.members.filter((m) => !m.removed && m.joined)
  const readers = members.filter((m) => m.role === 'reader')
  const qualified = members.filter(
    (m) =>
      m.role === 'reviewer' &&
      m.qualification &&
      m.qualification.until > now &&
      (!o.scope || norm(m.qualification.scope) === norm(o.scope)),
  )
  const cases = orgCases(s, o)
  const licenses = o.grants.filter(
    (g) =>
      inspect(s, o, g, now) === 'Active' &&
      (!g.marketplace || g.listing) &&
      (!o.scope || cases.some((c) => c.id === g.source && norm(c.model) === norm(o.scope!))),
  )
  const licenseEnd = licenses.length
    ? Math.max(...licenses.map((g) => g.license!.until))
    : undefined
  return {
    scope: o.scope,
    licensed: licenses.length > 0,
    licenseEnd,
    joined: readers.length,
    reviewers: qualified.length,
    invites: o.members.filter((m) => !m.removed && !m.joined && m.expires > now).length,
    reports: o.paused ? 0 : readers.filter((m) => m.report && m.report.expires > now).length,
    followUps: waitingRequests(o, activeRequests(o, now)).length,
  }
}
