import { change, newOrg } from './partners.ts'
import { check, type Studio } from './studio.ts'
import type { Listing } from './market.ts'

// Only the sample workspace can request this virtual organization. Read-only
// discovery leaves D1 untouched. The first mutation persists the same stable IDs.
export const sampleShop = 'market-sample'
const examples: Array<Listing & { source: string; scope: string; expert: string }> = [
  {
    id: 'seals',
    source: 'c0',
    scope: 'Atlas 40',
    expert: 'expert',
    category: 'Packaging',
    headline: 'When carton seams split',
    overview:
      'Compare failures on different lines and shifts to narrow down the source of a broken seal.',
  },
  {
    id: 'labels',
    source: 'c3',
    scope: 'Axis 8',
    expert: 'labels-expert',
    category: 'Quality',
    headline: 'A label that slowly drifts',
    overview:
      'Trace a gradual alignment change on long runs using records from the affected production window.',
  },
  {
    id: 'opening',
    source: 'c4',
    scope: 'Open checklist',
    expert: 'opening-expert',
    category: 'Retail',
    headline: 'Why store openings run late',
    overview:
      'Investigate the gap between a team finishing its opening tasks and the doors actually opening.',
  },
  {
    id: 'inserts',
    source: 'c5',
    scope: 'Atlas 40',
    expert: 'expert',
    category: 'Packaging',
    headline: 'The wrong insert in a sealed order',
    overview:
      'Compare order histories when customers receive the right product with the wrong printed instructions.',
  },
]
export function sampleMarket(s: Studio, now: number) {
  if (s.organizations.some((o) => o.id === sampleShop)) return
  check(s.organizations.length < 12, 'The sample workspace has reached its organization limit.')
  const o = newOrg('Northstar Supply', true, now)
  o.id = sampleShop
  const actor = { userId: 'sample', email: 'owner@example.org', fullName: null }
  for (const e of examples) {
    const c = s.cases.find(
      (c) =>
        c.id === e.source &&
        c.version === 1 &&
        c.model === e.scope &&
        c.status === 'Approved' &&
        c.consent,
    )
    if (!c) continue
    let expert = o.members.find((m) => m.id === e.expert)
    if (!expert) {
      expert = {
        ...o.members[0],
        id: e.expert,
        account: 'demo-' + e.expert,
        email: e.expert + '@example.org',
        qualification: { ...o.members[0].qualification!, scope: e.scope },
      }
      o.members.push(expert)
    }
    change(
      s,
      o,
      undefined,
      { type: 'request', source: c.id, expert: expert.id, confirm: true },
      actor,
      now,
    )
    const id = (o.grants[0].id = 'license-' + e.id)
    change(
      s,
      o,
      expert,
      {
        type: 'decide',
        id,
        accept: true,
        confirm: true,
        note: 'Fictional review of the supporting record and its limits.',
      },
      actor,
      now,
    )
    change(
      s,
      o,
      undefined,
      { type: 'issue', id, agreement: 'DEMO-' + e.id, limit: 24, days: 90, confirm: true },
      actor,
      now,
    )
    change(
      s,
      o,
      undefined,
      {
        type: 'publishListing',
        id,
        headline: e.headline,
        overview: e.overview,
        category: e.category,
        confirm: true,
      },
      actor,
      now,
    )
    o.grants[0].listing!.id = e.id
  }
  o.grants.reverse()
  s.organizations.push(o)
}
