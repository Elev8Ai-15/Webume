import { z } from 'zod'
import { check } from './studio.ts'
import type { Member, Organization } from './partners.ts'

const id = z.string().trim().min(1).max(80)
export const pilotActions = [
  z.object({ type: z.literal('shareReport'), reader: id, confirm: z.literal(true) }).strict(),
  z.object({ type: z.literal('withdrawReport'), id }).strict(),
  z.object({ type: z.literal('receiveReport'), id, followUp: z.boolean() }).strict(),
] as const
type PilotAction = z.infer<(typeof pilotActions)[number]>

export const activeRequests = (o: Organization, now: number) =>
  o.paused
    ? []
    : o.members.flatMap((m) => {
        const r = m.report
        return m.role === 'reader' &&
          !m.removed &&
          m.joined &&
          r?.receipt?.followUp &&
          r.expires > now
          ? [{ id: r.id, reader: m.email, at: r.receipt.at, expires: r.expires }]
          : []
      })

export const waitingRequests = (o: Organization, live: ReturnType<typeof activeRequests>) =>
  live.filter((r) => !o.followUps?.some((t) => t.report === r.id))

function median(values: number[]) {
  if (!values.length) return null
  const ordered = [...values].sort((a, b) => a - b)
  const i = Math.floor(ordered.length / 2)
  return (ordered[i] + ordered[Math.floor((ordered.length - 1) / 2)]) / 2
}

// Build a new numeric projection. Never pass source text, member details, case
// identifiers or invoice fields into the saved report or its download.
export function summarize(runs: Organization['runs'], reader: string) {
  return comparisonSummary(runs.filter((r) => r.reader === reader))
}
export function comparisonSummary(own: Organization['runs']) {
  const graded = own.filter((r) => r.grant && r.score)
  const unmatched = own.filter((r) => !r.grant).length
  const pairs = graded.filter((r) => r.score!.usual && r.score!.accept)
  return {
    total: own.length,
    unmatched,
    ungraded: own.length - unmatched - graded.length,
    graded: graded.length,
    usual: graded.filter((r) => r.score!.usual).length,
    confirmed: graded.filter((r) => r.score!.accept).length,
    paired: pairs.length,
    before: median(pairs.map((r) => r.minutes)),
    after: median(pairs.map((r) => r.score!.minutes)),
    difference: median(pairs.map((r) => r.minutes - r.score!.minutes)),
  }
}
export type Summary = ReturnType<typeof summarize>
export type PilotReport = {
  id: string
  at: number
  expires: number
  summary: Summary
  receipt?: { at: number; followUp: boolean }
}

export function reportChange(o: Organization, m: Member | undefined, a: PilotAction, now: number) {
  if (a.type === 'withdrawReport') {
    check(!m, 'Only the owner may withdraw a report.')
    const target = o.members.find((x) => x.report?.id === a.id)
    check(target, 'Report unavailable.')
    delete target.report
    return 'Withdrew the pilot report for ' + target.email
  }
  check(!o.paused, 'Resume this organization first.')
  if (a.type === 'receiveReport') {
    const report = m?.report
    check(
      m &&
        m.joined &&
        !m.removed &&
        m.role === 'reader' &&
        report &&
        report.id === a.id &&
        report.expires > now,
      'Report unavailable.',
    )
    check(!report.receipt, 'Receipt already recorded.')
    report.receipt = { at: now, followUp: a.followUp }
    return a.followUp
      ? 'Acknowledged pilot report and requested a follow-up'
      : 'Acknowledged pilot report'
  }
  check(!m, 'Only the owner may share a report.')
  const reader = o.members.find(
    (x) => x.id === a.reader && x.role === 'reader' && x.joined && !x.removed,
  )
  check(reader, 'Choose a reader who has joined.')
  check(!reader.report || reader.report.expires <= now, 'Withdraw the active report first.')
  const summary = summarize(o.runs, reader.id)
  check(summary.graded + summary.unmatched > 0, 'Finish a review or record a no-match first.')
  reader.report = { id: crypto.randomUUID(), at: now, expires: now + 30 * 86400000, summary }
  return 'Shared a 30-day pilot report with ' + reader.email
}

export function pilotView(o: Organization, m: Member | undefined, now: number) {
  if (m) {
    if (
      !m.joined ||
      m.removed ||
      m.role !== 'reader' ||
      o.paused ||
      !m.report ||
      m.report.expires <= now
    )
      return {}
    return { report: m.report }
  }
  return {
    recipients: o.members
      .filter((x) => x.joined && !x.removed && x.role === 'reader')
      .map((x) => ({
        id: x.id,
        email: x.email,
        preview: summarize(o.runs, x.id),
        report: x.report,
        expired: !!x.report && x.report.expires <= now,
      })),
  }
}
