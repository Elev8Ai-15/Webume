import { z } from 'zod'
import { day, localAction, report } from './billing.ts'
import { check, type Studio, type Mode } from './studio.ts'
import { queue, runBatch, tasks, type ProviderRead } from './batches.ts'
import { contributionDemo } from './contribution-demo.ts'
import { reservedSeats } from './access.ts'
import { author, routed } from './contributions.ts'
import { inspect, norm } from './licenses.ts'
import { orgCases } from './contributions.ts'

const confirm = z.literal(true)
export const launchRequest = z
  .object({
    mode: z.enum(['personal', 'sample']),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .discriminatedUnion('type', [
        z.object({ type: z.literal('drill'), confirm }).strict(),
        z.object({ type: z.literal('tick') }).strict(),
        z
          .object({
            type: z.enum(['verify', 'connection', 'interrupt']),
            org: z.string().min(1).max(80),
            confirm,
          })
          .strict(),
        z
          .object({
            type: z.literal('automatic'),
            org: z.string().min(1).max(80),
            enabled: z.boolean(),
            confirm,
          })
          .strict(),
      ])
      .optional(),
  })
  .strict()
export type LaunchRequest = z.infer<typeof launchRequest>
export type LaunchAction = NonNullable<LaunchRequest['cmd']>
export type Sandbox = {
  configured: boolean
  scheduled: boolean
  ownerRoute: boolean
  contributorRoute: boolean
}
export const disconnected: Sandbox = {
  configured: false,
  scheduled: false,
  ownerRoute: false,
  contributorRoute: false,
}

export async function changeLaunch(
  data: Studio,
  mode: Mode,
  cmd: LaunchAction,
  now: number,
  read?: ProviderRead,
  probe?: () => Promise<boolean>,
) {
  const sample = mode === 'sample'
  if (cmd.type === 'drill') {
    check(sample, 'Rehearsals are only available in Sample.')
    const o = contributionDemo(data, now, true)
    delete o.enrollment!.gate
    o.enrollment!.probe = now
    localAction(o, { type: 'distribute', id: o.runs[0].id, confirm: true }, mode, now)
    o.billing!.distributions[0].failedAt = now
    return
  }
  if (cmd.type === 'tick') return runBatch(data, mode, now, 'automatic', undefined, read)
  const o = data.organizations.find((x) => x.id === cmd.org)
  check(o, 'Choose an organization you own.')
  if (cmd.type === 'interrupt') {
    check(
      sample && o.id === 'pilot-drill' && o.billing?.distributions.length,
      'Choose the sample drill.',
    )
    o.billing.distributions[0].failedAt = now
    return
  }
  if (cmd.type === 'connection') {
    check(!o.paused && (sample || probe), 'The test connection is unavailable.')
    const e = (o.enrollment ??= { applications: [] })
    if (sample || (await probe!())) e.probe = now
    else delete e.probe
    return
  }
  if (cmd.type === 'automatic') {
    check(!cmd.enabled || sample || read, 'Connect the sandbox before enabling checks.')
    check(cmd.enabled || o.billing?.automatic, 'Automatic checks are already off.')
    localAction(o, { type: 'automatic', enabled: cmd.enabled }, mode, now)
    return
  }
  check(tasks(o).length, 'There are no payments to check yet.')
  return runBatch(data, mode, now, 'manual', o.id, read)
}

const quantity = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's')
export function launchSnapshot(
  data: Studio,
  mode: Mode,
  version: number,
  now: number,
  settings: Sandbox = disconnected,
  batch?: Awaited<ReturnType<typeof changeLaunch>>,
) {
  const sample = mode === 'sample'
  const teams = data.organizations.map((o) => {
    const { setup, metrics, operations, awards, bills } = report(data, o, now)
    const work = tasks(o)
    const active = bills.find((b) => b.state !== 'Void')
    const tests: {
      name: string
      ok: boolean
      detail: string
      desk: 'access' | 'partners' | 'revenue'
    }[] = []
    const add = (
      name: string,
      ok: boolean,
      detail: string,
      desk: 'access' | 'partners' | 'revenue',
    ) => tests.push({ name, ok, detail, desk })
    const seats = reservedSeats(o, now)
    const general = (o.enrollment?.gate?.expires ?? 0) > now
    const pending = o.enrollment?.applications.filter((a) => a.status === 'Pending').length ?? 0
    const checked = (t?: number) => !!t && t <= now && t > now - day
    const probe = o.enrollment?.probe
    const connection = (sample || settings.configured) && checked(probe)
    const good =
      !!active &&
      active.state === 'Active' &&
      !active.stale &&
      active.remaining > 0 &&
      active.provider === (sample ? 'sample' : 'stripe')
    const failed = o.billing?.distributions.filter((d) => d.failedAt).length ?? 0
    const unverified = work.filter((w) =>
      w.kind === 'transfer'
        ? !checked(w.transfer.checked)
        : !checked(o.billing?.bills.find((b) => b.id === w.id)?.checked),
    ).length
    const issues = [...operations.issues]
    if (operations.failed) issues.push('A payment check failed')
    if (metrics.flagged && !failed) issues.push('Review previously distributed royalties')
    if (metrics.heldAmount) issues.push('Resolve held royalties')
    if (operations.stale) issues.push('Refresh stale payments')
    if (bills.some((b) => b.disputed)) issues.push('Review a disputed payment')
    const sources = orgCases(data, o)
    const activeLicenses = o.grants.filter(
      (g) =>
        inspect(data, o, g, now) === 'Active' &&
        (!g.marketplace || g.listing) &&
        (!o.scope || sources.some((c) => c.id === g.source && norm(c.model) === norm(o.scope!))),
    )
    const missing = activeLicenses.filter((g) => {
      const a = author(o, g.source)
      return a
        ? !(
            (sample || settings.contributorRoute) &&
            routed(a, sample) &&
            checked(a.verification?.at)
          )
        : !(
            sample ||
            (settings.ownerRoute &&
              o.billing?.recipient &&
              checked(o.billing.recipient.at) &&
              o.billing.recipient.details &&
              o.billing.recipient.transfers &&
              o.billing.recipient.payouts &&
              o.billing.recipient.requirements)
          )
    }).length
    add(
      'Controlled access',
      !o.paused && !general && !pending,
      o.paused
        ? 'Resume the organization.'
        : general
          ? 'Close general registration before a named pilot.'
          : pending
            ? quantity(pending, 'request') + (pending === 1 ? ' needs' : ' need') + ' a decision.'
            : seats.length
              ? quantity(seats.length, 'named link') + ' pending.'
              : 'General registration is closed.',
      'access',
    )
    add(
      'Reader and reviewer',
      setup.joined > 0 && setup.reviewers > 0,
      quantity(setup.joined, 'active reader') +
        ' · ' +
        quantity(setup.reviewers, 'qualified reviewer'),
      'partners',
    )
    add(
      'Licensed expertise',
      !!activeLicenses.length,
      activeLicenses.length
        ? 'An approved license has uses remaining.'
        : 'Assign a reviewer and issue a current license.',
      'partners',
    )
    add(
      'Sandbox connection',
      connection,
      connection
        ? sample
          ? 'Simulated connection verified.'
          : 'Stripe test connection checked in the last day.'
        : sample || settings.configured
          ? 'Check the connection below.'
          : 'Configure the owner, origin and test key.',
      'access',
    )
    add(
      'Funded package',
      good,
      good
        ? quantity(active.remaining, 'funded use') + ' remaining.'
        : active?.stale
          ? 'Refresh payment status.'
          : active
            ? 'Invoice status · ' + active.state
            : 'Create and fund a test invoice.',
      'revenue',
    )
    add(
      'Royalty destination',
      activeLicenses.length > 0 && missing === 0,
      !activeLicenses.length
        ? 'License a case to identify the payee.'
        : missing
          ? 'Verify recipients for ' + quantity(missing, 'active license') + '.'
          : 'All active licenses have a checked recipient.',
      'revenue',
    )
    add(
      'Reconciliation',
      work.length > 0 && !unverified && !issues.length,
      issues[0] ??
        (!work.length
          ? 'No payment history yet.'
          : unverified
            ? quantity(unverified, 'record') +
              (unverified === 1 ? ' needs' : ' need') +
              ' a current check.'
            : 'Payments and transfer records agree.'),
      'revenue',
    )
    return {
      id: o.id,
      name: o.name,
      tests,
      issues,
      passed: tests.filter((x) => x.ok).length,
      paused: o.paused,
      automatic: operations.automatic,
      probe,
      audit: o.billing?.audit,
      scheduledAt: o.billing?.lastScheduled,
      count: work.length,
      due: work.filter((x) => x.due <= now).length,
      failed,
      paymentCount: work.filter((x) => x.kind === 'invoice').length,
      transferCount: work.filter((x) => x.kind === 'transfer').length,
      credits: awards.length,
      held: metrics.heldAmount,
      recovery: metrics.flagged,
    }
  })
  const due = queue(data, now, 'automatic').length
  return {
    version,
    teams,
    due,
    settings: sample ? disconnected : settings,
    at: now,
    batch: batch || undefined,
  }
}
export type LaunchSnapshot = ReturnType<typeof launchSnapshot>
