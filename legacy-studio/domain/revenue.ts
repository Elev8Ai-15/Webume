import type { Actor } from './store.ts'
import { checks } from './operations.ts'
import { change, newOrg, type Organization } from './partners.ts'
import { localAction, type BillingCommand } from './billing.ts'
import { check, type Studio, type Mode } from './studio.ts'

// Rehearse with the same approvals, locked answers and scoring code used by real teams.
export function prepare(
  s: Studio,
  mode: Mode,
  orgId: string | undefined,
  cmd: BillingCommand | undefined,
  now: number,
  owner?: Actor,
) {
  s.organizations ??= []
  if (mode === 'sample' && !s.organizations.length)
    s.organizations.push(newOrg('Harbor Packaging', true, now, true))
  if (cmd?.type === 'onboard') {
    check(
      !orgId && s.organizations.length < 12,
      'Start a new customer from your owner workspace. Limit 12.',
    )
    check(
      !s.organizations.some((o) => o.name.trim().toLowerCase() === cmd.name.toLowerCase()),
      'Use a different customer name.',
    )
    const demo = mode === 'sample'
    check(!demo || (!cmd.reader && !cmd.reviewer), 'Sample uses fictional accounts only.')
    const o = newOrg(cmd.name, demo, now)
    o.scope = cmd.scope
    if (demo && o.members[0].qualification) o.members[0].qualification.scope = cmd.scope
    s.organizations.unshift(o)
    if (!demo) {
      check(
        owner && cmd.reader && cmd.reviewer && cmd.reader !== cmd.reviewer,
        'Use a different account for each role.',
      )
      for (const role of ['reader', 'reviewer'] as const) {
        change(s, o, undefined, { type: 'invite', role, email: cmd[role]! }, owner, now, mode)
      }
    }
    localAction(o, { type: 'invoice', plan: cmd.plan }, mode, now)
    return o
  }
  if (cmd?.type !== 'practice') {
    const o = s.organizations.find((v) => v.id === orgId)
    if (cmd || orgId) check(o, 'Choose an organization you own.')
    return o
  }
  check(!orgId, 'Start the practice pilot from the workspace.')
  return practicePilot(s, mode, now)
}
export const renewalSample = { id: 'renewal-sample', name: 'Juniper Cartons' }
const pilots = {
  revenue: { id: 'demo-coast', name: 'Coastline Cartons', code: 'CC-', agreement: 'SAMPLE-COAST' },
  retention: {
    id: 'retention-sample',
    name: 'Bayline Packaging',
    code: 'BP-',
    agreement: 'SAMPLE-BAY',
  },
  renewal: { ...renewalSample, code: 'JC-', agreement: 'SAMPLE-JUNIPER' },
  executive: {
    id: 'executive-sample',
    name: 'Orchard Paper',
    code: 'OP-',
    agreement: 'SAMPLE-ORCHARD',
  },
}
export function practicePilot(
  s: Studio,
  mode: Mode,
  now: number,
  variant: keyof typeof pilots = 'revenue',
) {
  const renewal = variant === 'renewal' || variant === 'executive'
  const { id: idForPilot, name: company, code, agreement } = pilots[variant]
  check(
    mode === 'sample' &&
      s.organizations.length < 12 &&
      !s.organizations.some(
        (v) => v.id === idForPilot || v.name.toLowerCase() === company.toLowerCase(),
      ),
    'The practice pilot is available once in Sample.',
  )
  const source = s.cases.find((c) => c.id === 'c0' && c.status === 'Approved' && c.consent)
  check(source, 'The original carton case is unavailable. Use another organization to rehearse.')
  const o = newOrg(company, true, now)
  o.id = idForPilot
  s.organizations.unshift(o)
  const [expert, reader] = o.members
  const actor = { userId: 'sample-only', email: 'owner@example.org', fullName: null }
  localAction(o, { type: 'invoice', plan: 'pilot' }, mode, now)
  localAction(o, { type: 'collect', id: o.billing!.bills[0].id, confirm: true }, mode, now)
  change(
    s,
    o,
    undefined,
    { type: 'request', source: source.id, expert: expert.id, confirm: true },
    actor,
    now,
  )
  const id = o.grants[0].id
  change(
    s,
    o,
    expert,
    {
      type: 'decide',
      id,
      accept: true,
      note: 'Sample evidence supported by the lot comparison.',
      confirm: true,
    },
    actor,
    now,
  )
  change(
    s,
    o,
    undefined,
    {
      type: 'issue',
      id,
      days: renewal ? 90 : 30,
      limit: renewal ? 18 : 5,
      agreement,
      confirm: true,
    },
    actor,
    now,
  )
  for (const [i, accept] of [true, true, false].entries()) {
    change(
      s,
      o,
      reader,
      {
        type: 'test',
        ticket: code + (601 + i),
        model: source.model,
        query: source.symptom + '. ' + source.clue,
        baseline: 'Review the handoff between shifts.',
        minutes: 16 + i,
        confirm: true,
      },
      actor,
      now,
    )
    const run = o.runs[0]
    change(
      s,
      o,
      reader,
      {
        type: 'answer',
        id: run.id,
        answer: 'Possible lot variation across packaging lines.',
        minutes: 7 + i,
      },
      actor,
      now,
    )
    change(
      s,
      o,
      expert,
      {
        type: 'grade',
        id: run.id,
        accept,
        usual: false,
        confirm: true,
        note: accept
          ? 'The sample closed record confirmed the lot change.'
          : 'The closed record did not support that cause.',
      },
      actor,
      now,
    )
  }
  return o
}
export function offlineAction(o: Organization, a: BillingCommand, mode: Mode, now: number) {
  if (a.type === 'practice' || a.type === 'onboard') return
  if (a.type === 'recipient' || a.type === 'reconcile') {
    check(mode === 'sample', 'Use the configured Stripe sandbox.')
    const account = (o.billing ??= { bills: [], distributions: [] })
    if (a.type === 'recipient') {
      account.recipient = {
        at: now,
        details: true,
        transfers: true,
        payouts: true,
        requirements: true,
      }
    } else {
      const list = checks(o, now, !a.dueOnly)
      check(list.length > 0 && (!a.dueOnly || account.automatic), 'No checks are due.')
      for (const b of list) b.checked = now
      account.scan = { at: now, verified: list.length, failed: 0 }
    }
    return
  }
  if (a.type === 'collect')
    check(
      !o.renewals?.some((p) => p.invoice === a.id),
      'The assigned customer must complete this renewal.',
    )
  localAction(o, a, mode, now)
}
