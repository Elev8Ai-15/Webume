import { nextCheck } from './operations.ts'
import { check, type Mode, type Studio } from './studio.ts'
import type { Organization } from './partners.ts'
import type { BatchResult, Distribution } from './billing.ts'

export type Work = { o: Organization; at: number; due: number } & (
  { kind: 'invoice'; id: string } | { kind: 'transfer'; transfer: Distribution }
)
export type ProviderRead = (item: Work) => Promise<boolean>
type Trigger = BatchResult['trigger']

export function tasks(o: Organization) {
  const rows: Work[] = []
  for (const b of o.billing?.bills ?? []) {
    const due = nextCheck(b)
    if (due !== undefined)
      rows.push({ o, kind: 'invoice', id: b.id, at: b.failedAt ?? b.checked ?? 0, due })
  }
  for (const d of o.billing?.distributions ?? []) {
    const due = d.failedAt ? d.failedAt + 900000 : d.checked ? d.checked + 21600000 : 0
    rows.push({ o, kind: 'transfer', transfer: d, at: d.failedAt ?? d.checked ?? 0, due })
  }
  return rows
}
export function queue(data: Studio, now: number, trigger: Trigger, focus?: string) {
  const automatic = trigger !== 'manual'
  return data.organizations
    .filter((o) => (automatic ? o.billing?.automatic : focus === o.id))
    .flatMap(tasks)
    .filter((x) => !automatic || x.due <= now)
    .sort(
      (a, b) =>
        (automatic ? a.due - b.due : a.at - b.at) ||
        (a.o.billing?.audit?.at ?? 0) - (b.o.billing?.audit?.at ?? 0),
    )
}

// Opted-in jobs read due records across organizations. A manual retry is scoped to the
// selected team. A failed record cannot overwrite a separate successful check.
export async function runBatch(
  data: Studio,
  mode: Mode,
  now: number,
  trigger: Trigger,
  focus?: string,
  read?: ProviderRead,
) {
  const list = queue(data, now, trigger, focus).slice(0, 3)
  const updates = new Map<Organization, BatchResult>()
  const invoiceFailures = new Map<Organization, number>()
  let failed = 0
  for (const item of list) {
    const o = item.o
    let result = updates.get(o)
    if (!result) {
      result = { at: now, trigger, invoices: 0, transfers: 0, failed: 0 }
      updates.set(o, result)
    }
    const bill = o.billing!.bills.find(
      (x) => x.id === (item.kind === 'invoice' ? item.id : item.transfer.bill),
    )
    const record = item.kind === 'invoice' ? bill : item.transfer
    let valid = false
    if (mode === 'sample') {
      check(bill?.provider === 'sample' && record, 'Unknown sample payment.')
      valid = item.kind === 'invoice' || item.transfer.ref === 'SIM-' + item.transfer.run
    } else {
      check(read, 'An authenticated sandbox is required.')
      valid = await read(item)
    }
    if (item.kind === 'invoice') result.invoices++
    else result.transfers++
    // The sandbox invoice reader atomically replaces the entire validated bill set.
    if (record && (mode === 'sample' || item.kind === 'transfer')) {
      if (valid) {
        record.checked = now
        delete record.failedAt
      } else record.failedAt = now
    }
    if (!valid) {
      if (item.kind === 'invoice') invoiceFailures.set(o, (invoiceFailures.get(o) ?? 0) + 1)
      result.failed++
      failed++
    }
  }
  for (const [o, result] of updates) {
    const account = o.billing!
    if (result.invoices) {
      const failures = invoiceFailures.get(o) ?? 0
      account.scan = { at: now, verified: result.invoices - failures, failed: failures }
    }
    account.audit = result
    if (trigger === 'scheduled') account.lastScheduled = now
  }
  return { processed: list.length, failed, teams: updates.size }
}
