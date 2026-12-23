import { z } from 'zod'
import { day, report } from './billing.ts'
import { check, type Studio, type Mode } from './studio.ts'
import { salesView, myLead, sampleBuyer } from './sales.ts'
import { retentionSnapshot } from './retention.ts'

export const executiveRequest = z
  .object({
    mode: z.enum(['sample', 'personal']),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .object({ type: z.literal('walkthrough'), confirm: z.literal(true) })
      .strict()
      .optional(),
  })
  .strict()
export type ExecutiveInput = z.infer<typeof executiveRequest>

export function additions(s: Studio, mode: Mode) {
  if (mode !== 'sample' || JSON.stringify(s).length > 535000) return []
  const available = (id: string, name: string) =>
    !s.organizations.some((o) => o.id === id || o.name.trim().toLowerCase() === name.toLowerCase())
  const carton = s.cases.some((c) => c.id === 'c0' && c.status === 'Approved' && c.consent)
  const list: string[] = []
  if (carton && available('executive-sample', 'Orchard Paper')) list.push('Orchard Paper')
  if (available('pilot-drill', 'Cedar Supply')) list.push('Cedar Supply')
  if (carton && available('retention-sample', 'Bayline Packaging')) list.push('Bayline Packaging')
  if (
    !myLead(s, sampleBuyer('retail')) &&
    available('', 'Willow Retail') &&
    s.cases.some(
      (c) =>
        c.id === 'c1' &&
        c.version === 1 &&
        c.consent &&
        ['Approved', 'In review'].includes(c.status),
    )
  )
    list.push('Willow Retail')
  return list.slice(0, Math.max(0, 12 - s.organizations.length))
}

export type WindowDays = 7 | 30 | 90
type Payment = { at: number; cents: number }
// The current range includes today through the snapshot time. Compare the same elapsed hours.
export function collections(payments: Payment[], at: number, days: WindowDays) {
  const width = days === 7 ? 1 : days === 30 ? 3 : 10
  const start = Math.floor(at / day) * day - (days - 1) * day
  const offset = days * day
  const bars = Array.from({ length: days / width }, (_, i) => ({
    start: start + i * width * day,
    end: Math.min(at, start + (i + 1) * width * day - 1),
    cents: 0,
    count: 0,
  }))
  let current = 0,
    previous = 0
  for (const p of payments) {
    if (p.at >= start && p.at <= at) {
      current += p.cents
      const bar = bars[Math.floor((p.at - start) / (width * day))]
      bar.cents += p.cents
      bar.count++
    } else if (p.at >= start - offset && p.at <= at - offset) previous += p.cents
  }
  return {
    days,
    start,
    previousStart: start - offset,
    previousEnd: at - offset,
    previous,
    current,
    bars,
  }
}
type Desk =
  'launch' | 'revenue' | 'retention' | 'access' | 'plans' | 'renewals' | 'partners' | 'activate'
type Alert = { priority: 'Resolve' | 'Review' | 'Plan'; title: string; desk: Desk; org?: string }
export function executiveSnapshot(s: Studio, mode: Mode, version: number, at: number) {
  const sales = salesView(s, mode, undefined, at)
  check(sales.kind === 'owner', 'Open your own sales desk.')
  const retention = retentionSnapshot(s, mode, version, at)
  const alerts: Alert[] = []
  const payments: Payment[] = []
  const totals = {
    gross: 0,
    refunds: 0,
    pending: 0,
    monthly: 0,
    distributed: 0,
    remaining: 0,
    heldAmount: 0,
    flagged: 0,
    net: 0,
    contributor: 0,
    owner: 0,
    renewing: 0,
    stopping: 0,
    matched: 0,
    reviewed: 0,
    confirmed: 0,
  }
  const awaiting = sales.rows.filter((r) => r.status === 'Requested').length
  if (awaiting)
    alerts.push({
      priority: 'Review',
      title: 'Sales requests awaiting a decision · ' + awaiting,
      desk: 'plans',
    })
  const teams = s.organizations
    .map((o) => {
      const r = report(s, o, at)
      const { metrics: m, operations, usage } = r
      const t = retention.teams.find((x) => x.id === o.id)
      const latest = r.bills.find((b) => b.state !== 'Void')
      for (const key of Object.keys(m) as (keyof typeof m)[]) totals[key] += m[key]
      for (const b of r.bills) if (b.paid) payments.push({ at: b.paid, cents: b.cents })
      for (const a of r.awards) totals[a.beneficiary ? 'contributor' : 'owner'] += a.cents
      totals.matched += usage.matched
      totals.reviewed += usage.reviewed
      totals.confirmed += usage.confirmed
      if (m.monthly) totals.renewing++
      if (latest?.plan === 'team' && latest.stop && ['Active', 'Used up'].includes(latest.state))
        totals.stopping++
      const add = (priority: Alert['priority'], title: string, desk: Desk) =>
        alerts.push({ priority, title, desk, org: o.id })
      const applications =
        o.enrollment?.applications.filter((a) => a.status === 'Pending').length ?? 0
      const failed = o.billing?.distributions.some((d) => d.failedAt)
      const flagged =
        m.flagged ||
        failed ||
        operations.failed ||
        operations.issues.length ||
        m.heldAmount ||
        r.bills.some((b) => b.disputed)
      if (flagged)
        add(
          'Resolve',
          m.flagged || failed
            ? 'Reconcile royalty transfer'
            : m.heldAmount
              ? 'Review held royalties'
              : 'Reconcile payment records',
          'launch',
        )
      else if (operations.stale) add('Resolve', 'Refresh payment verification', 'revenue')
      else if (t?.action.status === 'Blocked')
        add('Resolve', t.action.title, t.action.desk === 'reports' ? 'retention' : t.action.desk)
      if (applications) add('Review', 'Access requests · ' + applications, 'access')
      if (t?.due) add('Review', 'Follow-ups due or waiting · ' + t.due, 'retention')
      if (!o.paused && t?.action.status !== 'Blocked' && !flagged && !operations.stale) {
        if (r.renewalPending || (latest?.renewal && latest.state === 'Open'))
          add('Plan', 'Check renewal progress', 'renewals')
        else if (t?.ending) add('Plan', 'Term ends within seven days', 'retention')
        else if (t && ['Setup', 'Review', 'Renewal', 'Ended'].includes(t.action.status))
          add('Plan', t.action.title, t.action.desk === 'reports' ? 'retention' : t.action.desk)
      }
      return {
        id: o.id,
        name: o.name,
        paused: o.paused,
        plan: t?.term?.plan,
        state: t?.term?.state,
        until: t?.term?.until,
        stop: t?.term?.stop,
        status: t?.action.status,
        terms: t?.history.length ?? 0,
        ending: !!t?.ending,
        due: t?.due ?? 0,
        gross: m.gross,
        monthly: m.monthly,
        confirmed: usage.confirmed,
        reviewed: usage.reviewed,
        renewal: !!t?.renewal,
      }
    })
    .sort((a, b) => b.gross - a.gross || a.name.localeCompare(b.name))
  const rank = { Resolve: 0, Review: 1, Plan: 2 }
  alerts.sort((a, b) => rank[a.priority] - rank[b.priority])
  return {
    mode,
    at,
    version,
    teams,
    alerts,
    totals,
    retention: retention.stats,
    sales: { metrics: sales.metrics, channels: sales.channels },
    additions: additions(s, mode),
    periods: {
      7: collections(payments, at, 7),
      30: collections(payments, at, 30),
      90: collections(payments, at, 90),
    },
  }
}
export type ExecutiveSnapshot = ReturnType<typeof executiveSnapshot>
