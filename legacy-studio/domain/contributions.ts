import { z } from 'zod'
import { check, reviewGaps, type Case, type Credit, type Studio, type Ticket } from './studio.ts'
import type { Application } from './access.ts'
import type { Organization } from './partners.ts'

const detail = z.string().trim().min(8).max(650)
export const contribution = z
  .object({
    title: z.string().trim().min(3).max(110),
    model: z.string().trim().min(2).max(75),
    symptom: detail,
    clue: detail,
    cause: detail,
    evidence: detail,
    limits: detail,
  })
  .strict()
export type Contribution = z.infer<typeof contribution>
export type Vault = { revisions: Case[]; tickets: Ticket[]; credits: Credit[] }

export function submitCase(a: Application, data: Contribution, now: number) {
  check(
    a.role === 'contributor' && a.status === 'Approved' && a.pitch?.state === 'Accepted',
    'An accepted contributor outline is required.',
  )
  const vault = (a.vault ??= { revisions: [], tickets: [], credits: [] })
  const last = vault.revisions[0]
  check(!last || last.status === 'Returned', 'This revision is already submitted or retired.')
  check(vault.revisions.length < 10, 'This contribution has reached its revision limit.')
  const id = 'contrib-' + crypto.randomUUID()
  const c: Case = {
    ...data,
    id,
    chapter: a.id,
    series: last?.series ?? id,
    version: vault.revisions.length + 1,
    origin: 'Organization contribution',
    consent: true,
    status: 'In review',
    at: now,
  }
  check(reviewGaps(c).length === 0, 'Complete the observation, cause, evidence and limits.')
  vault.revisions.unshift(c)
}

export function retireCases(a: Application, now: number) {
  for (const c of a.vault?.revisions ?? []) {
    c.status = 'Withdrawn'
    c.consent = false
    c.title = 'Retired contribution'
    c.at = now
    c.symptom = c.clue = c.cause = c.limits = c.evidence = ''
    delete c.note
  }
}

// Contributions stay inside the organization. They are never inserted into an owner's
// personal cases, employer profile, or credits. Keep source identity after retirement.
export function orgCases(s: Studio, o: Organization) {
  return s.cases.concat(o.enrollment?.applications.flatMap((a) => a.vault?.revisions ?? []) ?? [])
}
export function author(o: Organization, source: string | undefined) {
  if (!source?.startsWith('contrib-')) return undefined
  const a = o.enrollment?.applications.find((x) =>
    x.vault?.revisions.some((c) => c.id === source && c.chapter === x.id),
  )
  check(
    a?.role === 'contributor' && a.vault,
    'Contribution attribution is missing. Review the ledger.',
  )
  return a
}
export function payee(o: Organization, run: string) {
  const trial = o.runs.find((x) => x.id === run)
  const g = o.grants.find((x) => x.id === trial?.grant)
  return author(o, g?.source)
}
export function routed(a: Application | undefined, simulated: boolean) {
  if (!a) return true
  const r = a.verification
  return (
    a.status === 'Approved' &&
    !!(simulated || a.destination) &&
    !!(r?.details && r.transfers && r.payouts && r.requirements)
  )
}
export function releaseView(o: Organization, a: Application) {
  const vault = a.vault
  if (!vault) return undefined
  const current = vault.revisions[0]
  const g = o.grants.find((x) => x.source === current.id)
  const awards = vault.credits.map((credit) => {
    const trial = o.runs.find((x) => x.id === credit.id)
    const bill = o.billing?.bills.find((x) => x.id === trial?.bill)
    const d = o.billing?.distributions.find((x) => x.run === credit.id)
    const blocked =
      d?.failedAt || !bill?.paid || bill.refunded || bill.disputed || bill.voided || bill.failedAt
    const status = d
      ? blocked
        ? 'Review recovery'
        : 'Distributed'
      : blocked || o.paused || !routed(a, bill?.provider === 'sample')
        ? 'On hold'
        : 'Ready'
    return {
      earned: credit.at,
      cents: credit.cents,
      version: vault.revisions.find((x) => x.id === credit.source)?.version,
      status,
      distributed: d?.at,
    }
  })
  // Deliberately omit tickets, reviewer identity, customer notes and provider IDs.
  const { id, title, model, symptom, clue, cause, evidence, limits, version, status, note } =
    current
  return {
    current: {
      id,
      title,
      model,
      symptom,
      clue,
      cause,
      evidence,
      limits,
      version,
      status,
      note,
    },
    requested: !!g && !g.revoked,
    license:
      g?.license && !g.revoked && status === 'Approved'
        ? { until: g.license.until, used: g.license.used, limit: g.license.limit }
        : undefined,
    history: vault.revisions
      .slice(1)
      .map((c) => ({ version: c.version, status: c.status, note: c.note })),
    awards,
  }
}
