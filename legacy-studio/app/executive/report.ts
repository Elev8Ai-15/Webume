import type { ExecutiveSnapshot, WindowDays } from '@/domain/executive'
import { csv } from '../shared'

const iso = (at: number) => new Date(at).toISOString()
export function exportExecutive(s: ExecutiveSnapshot, days: WindowDays) {
  const {
    totals: m,
    retention: r,
    sales: { metrics: f },
  } = s
  const period = s.periods[days]
  const usd = (n: number) => (n / 100).toFixed(2)
  const rows: (string | number)[][] = [
    ['Webume test metrics', 'Value', 'Unit', 'From UTC', 'Through UTC'],
    ['Workspace', s.mode, '', '', ''],
    ['Snapshot', iso(s.at), 'UTC', '', ''],
    ['Gross collected', usd(period.current), 'USD', iso(period.start), iso(s.at)],
    [
      'Prior gross collected',
      usd(period.previous),
      'USD',
      iso(period.previousStart),
      iso(period.previousEnd),
    ],
    ...period.bars.map((b) => ['Gross in interval', usd(b.cents), 'USD', iso(b.start), iso(b.end)]),
    ...Object.entries({
      'All-time collected': m.gross,
      Refunds: m.refunds,
      'Open invoices': m.pending,
      'Before other costs': m.net,
      'Monthly recurring': m.monthly,
      'Contributor credits': m.contributor,
      'Owner credits': m.owner,
      'Ready royalties': m.remaining,
      'Held royalties': m.heldAmount,
      'Distributed royalties': m.distributed,
      'Recovery review within distributed': m.flagged,
      'Funded first orders': f.cents,
    }).map(([name, n]) => [name, usd(n), 'USD', '', iso(s.at)]),
    ...Object.entries({
      Organizations: s.teams.length,
      'Renewing Team': m.renewing,
      'Team stopping': m.stopping,
      'Paid customers': r.paid,
      'Repeat customers': r.repeat,
      'Ending in seven days': r.ending,
      'Follow-ups due or waiting': r.due,
      'Saved plans': f.saved,
      Submitted: f.requested,
      Approved: f.approved,
      Funded: f.funded,
      'First use': f.used,
      'Matched tickets': m.matched,
      'Reviewed tickets': m.reviewed,
      'Confirmed tickets': m.confirmed,
      Actions: s.alerts.length,
    }).map(([name, n]) => [name, n, 'count', '', iso(s.at)]),
    ...s.sales.channels.flatMap((c) => [
      [c.source + ' requests', c.requested, 'count', '', iso(s.at)],
      [c.source + ' funded', c.funded, 'count', '', iso(s.at)],
    ]),
  ]
  csv(rows, 'Webume-executive-' + s.mode + '-' + days + 'd')
}
