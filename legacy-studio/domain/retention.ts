import { z } from 'zod'
import { check, type Mode, type Studio } from './studio.ts'
import { change, type Organization } from './partners.ts'
import { practicePilot } from './revenue.ts'
import { day, held, numberOf, plans, report } from './billing.ts'
import { comparisonSummary } from './pilot.ts'

export const reasons = ['Pilot check-in', 'Renewal review', 'Setup support'] as const
export const outcomes = [
  'Completed',
  'Interested in another term',
  'No renewal planned',
  'Closed without contact',
] as const
type Reason = (typeof reasons)[number] | 'Reader request'
type Outcome = (typeof outcomes)[number]
type Task = {
  id: string
  created: number
  updated: number
  reason: Reason
  due: string
  note: string
  report?: string
  bill?: string
}
export type FollowUp = Task & { closed?: { at: number; result: Outcome; summary: string } }
const id = z.string().uuid()
const org = z.string().trim().min(1).max(80)
const confirm = z.literal(true)
const fields = { org, due: z.string().date(), note: z.string().trim().min(3).max(300), confirm }
export const retentionRequest = z
  .object({
    mode: z.enum(['personal', 'sample']),
    version: z.number().int().nonnegative().optional(),
    cmd: z
      .discriminatedUnion('type', [
        z.object({ type: z.literal('demo'), confirm }).strict(),
        z.object({ type: z.literal('add'), reason: z.enum(reasons), ...fields }).strict(),
        z.object({ type: z.literal('plan'), report: id, ...fields }).strict(),
        z.object({ type: z.literal('edit'), id, ...fields }).strict(),
        z
          .object({
            type: z.literal('close'),
            org,
            id,
            result: z.enum(outcomes),
            summary: z.string().trim().min(3).max(300),
            confirm,
          })
          .strict(),
        z.object({ type: z.literal('reopen'), org, id, due: z.string().date(), confirm }).strict(),
      ])
      .optional(),
  })
  .strict()
export type RetentionInput = z.infer<typeof retentionRequest>
export type RetentionAction = NonNullable<RetentionInput['cmd']>
const dateKey = (time: number) => new Date(time).toISOString().slice(0, 10)
const activeRequests = (o: Organization, now: number) =>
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
function createDemo(s: Studio, mode: Mode, now: number) {
  check(mode === 'sample', 'Use Sample to try a renewal review.')
  const team = practicePilot(s, mode, now - 25 * day, 'retention')
  const reader = team.members.find((m) => m.role === 'reader')!
  const owner = { userId: 'sample-owner', email: 'owner@example.org', fullName: null }
  change(
    s,
    team,
    undefined,
    { type: 'shareReport', reader: reader.id, confirm: true },
    owner,
    now - day,
    mode,
  )
  change(
    s,
    team,
    reader,
    { type: 'receiveReport', id: reader.report!.id, followUp: true },
    { userId: reader.account!, email: reader.email, fullName: null },
    now,
    mode,
  )
}
export function updateRetention(s: Studio, mode: Mode, cmd: RetentionAction, now: number) {
  if (cmd.type === 'demo') return createDemo(s, mode, now)
  const o = s.organizations.find((x) => x.id === cmd.org)
  check(o, 'Select a customer you own.')
  const tasks = (o.followUps ??= [])
  const live = activeRequests(o, now)
  const bill = o.billing?.bills.find((b) => !b.voided)
  const matches = (id: string) => live.find((r) => r.id === id)
  const withinReport = (expires: number, due: string) =>
    check(due <= dateKey(expires - 1), 'Choose a date before report access ends.')
  const log = (detail: string) => o.log.unshift({ at: now, by: 'Owner', detail })
  if ('due' in cmd)
    check(
      cmd.due >= dateKey(now) && cmd.due <= dateKey(now + 365 * day),
      'Choose today or a date in the next 365 days (UTC).',
    )
  const unique = (reason: Reason, billId?: string) =>
    check(
      !tasks.some((x) => !x.closed && x.reason === reason && x.bill === billId && !x.report),
      'This follow-up is already open. Edit its date or notes instead.',
    )
  if (cmd.type === 'plan' || cmd.type === 'add') {
    check(tasks.length < 60, 'This customer has reached the follow-up limit.')
    const reason = cmd.type === 'plan' ? 'Reader request' : cmd.reason
    if (cmd.type === 'plan') {
      const request = matches(cmd.report)
      check(
        request && !tasks.some((t) => t.report === cmd.report),
        'This request is unavailable or already handled.',
      )
      withinReport(request.expires, cmd.due)
    } else {
      if (reason === 'Renewal review')
        check(bill?.paid && !held(bill), 'Choose a paid term without a hold.')
      unique(reason, bill?.id)
    }
    tasks.unshift({
      id: crypto.randomUUID(),
      reason,
      created: now,
      updated: now,
      due: cmd.due,
      note: cmd.note,
      bill: bill?.id,
      report: cmd.type === 'plan' ? cmd.report : undefined,
    })
    log('Scheduled ' + reason.toLowerCase() + ' · ' + cmd.due + ' UTC')
  } else {
    const task = tasks.find((t) => t.id === cmd.id)
    check(task, 'Follow-up unavailable.')
    const source = task.report ? matches(task.report) : undefined
    const missing = task.report && !source
    if (cmd.type === 'close') {
      check(!task.closed, 'This follow-up is already closed.')
      check(
        !missing || cmd.result === 'Closed without contact',
        'The reader request is unavailable. Close it without contact.',
      )
      check(
        !['Interested in another term', 'No renewal planned'].includes(cmd.result) ||
          (bill?.paid && !held(bill) && task.bill === bill.id && !o.paused),
        'Record renewal intentions only on the latest paid term without a hold.',
      )
      task.closed = { at: now, result: cmd.result, summary: cmd.summary }
      log('Closed ' + task.reason.toLowerCase() + ' · ' + cmd.result)
    } else {
      check(!missing, 'This reader request is no longer available.')
      if (source) withinReport(source.expires, cmd.due)
      if (cmd.type === 'reopen') {
        check(task.closed, 'This follow-up is open.')
        if (!task.report) unique(task.reason, task.bill)
        delete task.closed
        log('Reopened ' + task.reason.toLowerCase() + ' · ' + cmd.due + ' UTC')
      } else {
        check(!task.closed, 'Reopen this follow-up before editing.')
        task.note = cmd.note
        log('Updated ' + task.reason.toLowerCase() + ' · ' + cmd.due + ' UTC')
      }
      task.due = cmd.due
    }
    task.updated = now
  }
  check(o.log.length <= 800 && JSON.stringify(s).length < 600000, 'Pilot capacity reached.')
}

const daysLeft = (end: number, now: number) => Math.max(0, Math.ceil((end - now) / day))
const advice = (
  status: 'Blocked' | 'Setup' | 'Review' | 'Renewal' | 'On track' | 'Ended',
  title: string,
  detail: string,
  desk: 'revenue' | 'partners' | 'activate' | 'reports' | 'launch',
) => ({ status, title, detail, desk })
export function customer(s: Studio, o: Organization, now: number) {
  const today = dateKey(now)
  const { bills, setup, operations, metrics } = report(s, o, now)
  const latest = o.billing?.bills.find((b) => !b.voided)
  const b = bills.find((x) => x.id === latest?.id)
  const history = (o.billing?.bills ?? [])
    .filter((x) => x.paid && !held(x))
    .map((x) => {
      const runs = o.runs.filter((r) => r.bill === x.id && r.grant)
      const stats = comparisonSummary(runs)
      return {
        number: numberOf(x),
        plan: plans[x.plan].label,
        paid: x.paid!,
        until: x.until,
        uses: x.uses,
        matched: stats.total,
        reviewed: stats.graded,
        confirmed: stats.confirmed,
      }
    })
  const countable = !!latest?.paid && !held(latest)
  const runs = b ? o.runs.filter((r) => r.grant && r.bill === b.id) : []
  const evidence = comparisonSummary(runs)
  const last = runs[0]?.at
  const idle = b?.paid ? Math.max(0, Math.floor((now - (last ?? b.paid)) / day)) : undefined
  const ends = b?.until ? daysLeft(b.until, now) : undefined
  const ending = !!(countable && b?.until && b.until > now && b.until <= now + 7 * day)
  const requests = activeRequests(o, now)
  const tasks = (o.followUps ?? [])
    .map((t) => {
      const source = requests.find((x) => x.id === t.report)
      const term = bills.find((x) => x.id === t.bill)
      return {
        id: t.id,
        reason: t.reason,
        created: t.created,
        updated: t.updated,
        note: t.note,
        due: t.due,
        closed: t.closed,
        term: term?.number,
        current: !!term && term.id === b?.id,
        reader: source?.reader,
        expires: source?.expires,
        inactive: !!t.report && !source,
      }
    })
    .sort((a, b) =>
      a.closed && b.closed
        ? b.closed.at - a.closed.at
        : Number(!!a.closed) - Number(!!b.closed) || a.due.localeCompare(b.due),
    )
  const open = tasks.filter((t) => !t.closed)
  const incoming = requests.filter((r) => !o.followUps?.some((t) => t.report === r.id))
  const due = open.filter((t) => t.due <= today || t.inactive).length + incoming.length
  const intent = tasks.find(
    (t) =>
      t.current &&
      t.closed &&
      ['Interested in another term', 'No renewal planned'].includes(t.closed.result),
  )?.closed?.result
  const hasReview = open.some((t) => t.current && t.reason === 'Renewal review')
  const sale = s.sales?.leads.find(
    (l) => l.status === 'Approved' && l.org === o.id && l.bill === b?.id,
  )
  const { licenseEnd } = setup
  const licenseSoon = licenseEnd && b?.until && licenseEnd < b.until && licenseEnd <= now + 7 * day
  const recommend = () => {
    if (o.paused)
      return advice(
        'Blocked',
        'Review the pause',
        'The team is paused. Resolve access before discussing continued use.',
        'partners',
      )
    if (b && latest && held(latest))
      return advice(
        'Blocked',
        'Resolve the invoice hold',
        'The latest invoice is marked ' +
          b.state.toLowerCase() +
          '. Review it before planning another term.',
        'revenue',
      )
    if (
      operations.issues.length ||
      operations.failed ||
      metrics.flagged ||
      metrics.heldAmount ||
      bills.some((b) => b.disputed)
    )
      return advice(
        'Blocked',
        'Reconcile billing',
        'There is an unresolved payment, transfer or royalty issue. Check the ledger first.',
        'launch',
      )
    if (!b || !b.paid)
      return advice(
        'Setup',
        b ? 'Check the open invoice' : 'Review package options',
        'No paid term is available for this customer on the latest invoice.',
        'revenue',
      )
    if (b.stale || (b.subscriptionState && b.subscriptionState !== 'active' && !b.stop))
      return advice(
        'Blocked',
        'Verify payment status',
        'Check the latest test payment and subscription status before a review.',
        'revenue',
      )
    if (intent === 'No renewal planned' || (b.plan === 'team' && b.stop)) {
      const needsStop = b.plan === 'team' && !b.stop
      return advice(
        b.state === 'Expired' ? 'Ended' : 'Review',
        needsStop
          ? 'Check the renewal setting'
          : b.plan === 'team'
            ? 'Renewal is stopped'
            : 'No renewal planned',
        needsStop
          ? 'The recorded intention does not stop a subscription. Check the test renewal setting in Revenue.'
          : 'Respect the end of the term. Review any outstanding work before closing the pilot.',
        'revenue',
      )
    }
    if (evidence.ungraded)
      return advice(
        'Review',
        'Finish the comparison',
        'A matched ticket is missing an answer or grade. Check access and complete the review before assessing results.',
        sale ? 'activate' : 'partners',
      )
    if (b.state === 'Expired' || b.state === 'Used up') {
      if (b.plan === 'team')
        return advice(
          'Renewal',
          b.state === 'Expired' ? 'Verify the next term' : 'Review the allowance',
          'Check the existing subscription and its next invoice before considering more capacity.',
          'revenue',
        )
      return advice(
        'Ended',
        evidence.confirmed ? 'Review the finished pilot' : 'Review the evidence gap',
        evidence.confirmed
          ? 'Use the report to discuss whether another term would help. A Pilot ends automatically.'
          : 'The pilot has no confirmed matches. Find out why before proposing another term.',
        'reports',
      )
    }
    if (!setup.joined || !setup.reviewers || !setup.licensed)
      return advice(
        'Setup',
        'Restore readiness',
        !setup.joined
          ? 'No reader has joined. Check the reader invitation.'
          : !setup.reviewers
            ? 'A qualified reviewer is needed for this process.'
            : 'No active license covers this process. Check the revision and usage limits.',
        sale ? 'activate' : 'partners',
      )
    if (!runs.length)
      return advice(
        idle !== undefined && idle >= 7 ? 'Review' : 'Setup',
        'Guide the first match',
        'This term has no matches. Help the reader choose a permitted closed ticket.',
        sale ? 'activate' : 'partners',
      )
    if (!evidence.confirmed)
      return advice(
        'Review',
        'Review the missed outcomes',
        'No reviewed clue has been confirmed as useful this term. Check case fit and reviewer feedback first.',
        'reports',
      )
    if (licenseSoon)
      return advice(
        'Review',
        'Check license coverage',
        'The last current license for this process expires within seven days, before the package ends.',
        'partners',
      )
    if (intent === 'Interested in another term')
      return advice(
        'Renewal',
        'Interest recorded',
        'Review the current package and remaining allowance. Interest alone never starts a new term.',
        'revenue',
      )
    if (ending || b.remaining <= 1)
      return advice(
        'Renewal',
        hasReview
          ? 'Renewal review scheduled'
          : b.plan === 'pilot'
            ? 'Discuss the next pilot'
            : 'Review the Team term',
        (ending ? 'The term ends within seven days. ' : 'One match remains. ') +
          'Use the confirmed results and remaining allowance to review fit. ' +
          (b.plan === 'pilot'
            ? 'Pilot ends automatically.'
            : 'Check the existing renewal setting first.'),
        'reports',
      )
    if (idle !== undefined && idle >= 7)
      return advice(
        'Review',
        'Check in on usage',
        'There have been no new matches for at least seven days. Check whether the team needs help.',
        'partners',
      )
    return advice(
      'On track',
      'Share the results',
      'The customer has a confirmed match, a current license and remaining uses. Review the evidence with the reader.',
      'reports',
    )
  }
  const action = recommend()
  const priority =
    action.status === 'Blocked'
      ? 0
      : due > 0
        ? 1
        : ending
          ? 2
          : action.status === 'On track'
            ? 4
            : 3
  return {
    id: o.id,
    name: o.name,
    paused: o.paused,
    scope: o.scope,
    action,
    priority,
    term: b
      ? {
          plan: plans[b.plan].label,
          number: b.number,
          state: b.state,
          paid: b.paid,
          until: b.until,
          days: ends,
          remaining: b.remaining,
          uses: b.uses,
          recurring: b.plan === 'team',
          stop: !!b.stop,
          stale: b.stale,
        }
      : undefined,
    eligible: countable,
    canRecord: countable && !o.paused,
    ending,
    licenseEnd,
    last,
    idle,
    evidence,
    history,
    requests: incoming,
    tasks,
    intent,
    hasReview,
    open: open.length + incoming.length,
    due,
    nextDue: open[0]?.due,
    renewal: !!o.renewals?.length,
    guide: !!sale,
  }
}
export function retentionSnapshot(s: Studio, mode: Mode, version: number, now: number) {
  const teams = s.organizations
    .filter((o) => o.billing?.bills.length || o.followUps?.length || activeRequests(o, now).length)
    .map((o) => customer(s, o, now))
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.nextDue ?? '9999').localeCompare(b.nextDue ?? '9999') ||
        (a.term?.until ?? Infinity) - (b.term?.until ?? Infinity) ||
        a.name.localeCompare(b.name),
    )
  return {
    mode,
    version,
    at: now,
    today: dateKey(now),
    limit: dateKey(now + 365 * day),
    teams,
    canDemo:
      mode === 'sample' &&
      s.organizations.length < 12 &&
      !s.organizations.some(
        (o) => o.id === 'retention-sample' || o.name.toLowerCase() === 'bayline packaging',
      ) &&
      s.cases.some((c) => c.id === 'c0' && c.status === 'Approved' && c.consent),
    stats: {
      customers: teams.length,
      due: teams.reduce((a, t) => a + t.due, 0),
      ending: teams.filter((t) => t.ending).length,
      repeat: teams.filter((t) => t.history.length >= 2).length,
      paid: teams.filter((t) => t.history.length > 0).length,
      confirmed: teams.filter((t) => t.eligible && t.evidence.confirmed > 0).length,
    },
  }
}
export type RetentionSnapshot = ReturnType<typeof retentionSnapshot>
export type Customer = RetentionSnapshot['teams'][number]
