import { additions } from './executive.ts'
import { day } from './billing.ts'
import { practicePilot } from './revenue.ts'
import { changeLaunch } from './launch.ts'
import { salesChange } from './sales.ts'
import { renewalChange } from './renewals.ts'
import { updateRetention } from './retention.ts'
import { check, type Studio, type Mode } from './studio.ts'

// Only add missing examples. All changes use ordinary commands on a disposable copy.
export async function walkthrough(s: Studio, mode: Mode, at: number) {
  const names = additions(s, mode)
  check(
    mode === 'sample' && names.length,
    'No new practice customers available. Refresh to inspect your workspace.',
  )
  if (names.includes('Orchard Paper')) {
    const now = at - 2 * day
    const o = practicePilot(s, mode, now - 30 * day, 'executive')
    const reader = o.members.find((m) => m.role === 'reader')!
    renewalChange(
      s,
      o,
      undefined,
      mode,
      { type: 'propose', reader: reader.id, plan: 'team', confirm: true },
      now,
    )
    for (const type of ['accept', 'invoice', 'checkout'] as const)
      renewalChange(s, o, reader, mode, { type, id: o.renewals![0].id, confirm: true }, now)
  }
  if (names.includes('Cedar Supply'))
    await changeLaunch(s, mode, { type: 'drill', confirm: true }, at - 10 * day)
  if (names.includes('Bayline Packaging'))
    updateRetention(s, mode, { type: 'demo', confirm: true }, at)
  if (names.includes('Willow Retail'))
    salesChange(
      s,
      mode,
      { userId: 'sample-owner', email: 'owner@example.org', fullName: null },
      undefined,
      { type: 'startGuide', confirm: true },
      at - 16 * day,
    )
  check(JSON.stringify(s).length < 600000, 'This sample would exceed the workspace limit.')
}
