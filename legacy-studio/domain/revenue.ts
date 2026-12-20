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
) {
  s.organizations ??= []
  if (mode === 'sample' && !s.organizations.length)
    s.organizations.push(newOrg('Harbor Packaging', true, now, true))
  if (cmd?.type !== 'practice') {
    const o = s.organizations.find((v) => v.id === orgId)
    if (cmd || orgId) check(o, 'Choose an organization you own.')
    return o
  }
  check(
    mode === 'sample' &&
      !orgId &&
      s.organizations.length < 12 &&
      !s.organizations.some((v) => v.id === 'demo-coast'),
    'The practice pilot is available once in Sample.',
  )
  const source = s.cases.find((c) => c.id === 'c0' && c.status === 'Approved' && c.consent)
  check(source, 'The original carton case is unavailable. Use another organization to rehearse.')
  const o = newOrg('Coastline Cartons', true, now)
  o.id = 'demo-coast'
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
    { type: 'issue', id, days: 30, limit: 5, agreement: 'SAMPLE-COAST', confirm: true },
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
        ticket: 'CC-' + (601 + i),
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
  if (a.type !== 'practice') localAction(o, a, mode, now)
}
