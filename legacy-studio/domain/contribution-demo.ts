import { accessChange, sampleApplicant } from './access.ts'
import { change, newOrg } from './partners.ts'
import { localAction } from './billing.ts'
import { check, type Studio } from './studio.ts'

export const exampleContribution = {
  title: 'When two shifts counted the same delivery',
  model: 'Atlas 40',
  symptom: 'Inventory totals drifted after the morning handoff.',
  clue: 'Duplicate pallet references appeared in both shift logs.',
  cause: 'The same delivery was counted before and after the handoff.',
  evidence: 'Fictional redacted dock register and two matching pallet references.',
  limits: 'Applies only to a completed count with matching delivery references.',
}

// Exercise the real review, license and credit rules in a disposable sample organization.
export function contributionDemo(s: Studio, now: number, drill = false) {
  const idForDemo = drill ? 'pilot-drill' : 'contribution-demo'
  check(
    !s.organizations.some((x) => x.id === idForDemo) && s.organizations.length < 12,
    'Choose the existing contribution sample or check your organization limit.',
  )
  const o = newOrg(drill ? 'Cedar Supply' : 'Juniper Logistics', true, now)
  o.id = idForDemo
  s.organizations.unshift(o)
  const [reviewer, reader] = o.members
  const visitor = sampleApplicant('contributor')
  accessChange(s, o, undefined, { type: 'open', confirm: true }, now, true)
  accessChange(
    s,
    o,
    visitor,
    {
      type: 'apply',
      confirm: true,
      name: 'Sam Green',
      role: 'contributor',
      focus: 'Warehouse handoffs and inventory accuracy',
    },
    now,
    true,
  )
  const a = o.enrollment!.applications[0]
  accessChange(
    s,
    o,
    undefined,
    { type: 'decide', id: a.id, approve: true, note: 'Sample scope confirmed.', confirm: true },
    now,
    true,
  )
  const c = exampleContribution
  accessChange(
    s,
    o,
    visitor,
    { type: 'pitch', title: c.title, summary: c.symptom, confirm: true },
    now,
    true,
  )
  accessChange(
    s,
    o,
    undefined,
    {
      type: 'review',
      id: a.id,
      accept: true,
      note: 'Ready for independent review.',
      confirm: true,
    },
    now,
    true,
  )
  accessChange(
    s,
    o,
    visitor,
    { type: 'contribute', data: c, consent: true, confirm: true },
    now,
    true,
  )
  accessChange(s, o, visitor, { type: 'verify', confirm: true }, now, true)
  const source = a.vault!.revisions[0].id
  const owner = { userId: 'sample-owner', email: 'owner@example.org', fullName: null }
  change(
    s,
    o,
    undefined,
    { type: 'request', source, expert: reviewer.id, confirm: true },
    owner,
    now,
    'sample',
  )
  const id = o.grants[0].id
  change(
    s,
    o,
    reviewer,
    {
      type: 'decide',
      id,
      accept: true,
      note: 'The redacted dock register supports the finding.',
      confirm: true,
    },
    owner,
    now,
    'sample',
  )
  change(
    s,
    o,
    undefined,
    { type: 'issue', id, days: 30, limit: 5, agreement: 'DEMO-SCOPE', confirm: true },
    owner,
    now,
    'sample',
  )
  localAction(o, { type: 'invoice', plan: 'pilot' }, 'sample', now)
  localAction(o, { type: 'collect', id: o.billing!.bills[0].id, confirm: true }, 'sample', now)
  change(
    s,
    o,
    reader,
    {
      type: 'test',
      model: c.model,
      ticket: 'JN-401',
      query: c.symptom + ' ' + c.clue,
      baseline: 'Review the receiving totals for the last week.',
      minutes: 18,
      confirm: true,
    },
    owner,
    now,
    'sample',
  )
  const run = o.runs[0].id
  change(
    s,
    o,
    reader,
    {
      type: 'answer',
      id: run,
      answer: 'Compare repeated references between the two shifts.',
      minutes: 6,
    },
    owner,
    now,
    'sample',
  )
  change(
    s,
    o,
    reviewer,
    {
      type: 'grade',
      id: run,
      accept: true,
      usual: false,
      note: 'The source confirmed the duplicate count.',
      confirm: true,
    },
    owner,
    now,
    'sample',
  )
  return o
}
