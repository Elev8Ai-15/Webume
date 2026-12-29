import { freshPayment, held, stage } from './billing.ts'
import { orgCases } from './contributions.ts'
import { eligible, inspect, norm, qualified } from './licenses.ts'
import type { Member, Organization } from './partners.ts'
import type { Studio } from './studio.ts'

type Step =
  | 'paused'
  | 'join'
  | 'member'
  | 'billing'
  | 'qualify'
  | 'source'
  | 'request'
  | 'review'
  | 'issue'
  | 'test'
  | 'answer'
  | 'grade'
  | 'ended'
  | 'wait'
  | 'result'
  | 'report'
  | 'received'
type Next = 'owner' | 'reader' | 'reviewer'
export type Guide = {
  step: Step
  next: Next
  scope?: string
  target?: string
  // Sample role switches and fictional form defaults never identify real accounts.
  as?: string
  example?: string
  // A single graded comparison is visible here only to its owner.
  outcome?: { usual: boolean; confirmed: boolean; difference: number | null }
}

// Rebuild the next action from the same records that authorize the operation.
// No progress flag from the browser can approve a case, unlock a hint or grade a ticket.
export function activation(
  s: Studio,
  o: Organization,
  m: Member | undefined,
  now: number,
  demo: boolean,
): Guide | undefined {
  if (o.rollout?.intake) return
  const sale = s.sales?.leads.find((l) => l.org === o.id && l.status === 'Approved')
  if (!sale?.scope || !sale.reader || !sale.bill) return
  const scope = sale.scope
  const reader = o.members.find((x) => x.id === sale.reader && x.role === 'reader')
  if (!reader || (m && m.role === 'reader' && m.id !== reader.id) || m?.removed) return
  if (o.paused) return { step: 'paused', next: 'owner' }
  if (m && !m.joined) return { step: 'join', next: m.role }
  const bill = o.billing?.bills.find((b) => b.id === sale.bill)
  const within = (model: string) => norm(model) === norm(scope)
  const sources = orgCases(s, o).filter((c) => within(c.model))
  const grants = o.grants.filter((g) =>
    sources.some((c) => c.id === g.source && c.version === g.revision),
  )
  const run = o.runs.findLast(
    (r) => r.bill === bill?.id && r.grant && r.reader === reader.id && within(r.model),
  )
  const grant = grants.find((g) => g.id === run?.grant)
  const example = (source?: string) =>
    demo && (source === 'c0' || source === 'c1' || source === 'c5') ? source : undefined
  const wait: Guide = { step: 'wait', next: 'owner' }
  const owner = !m
  const reviewer = m?.role === 'reviewer'
  const route = (
    step: Step,
    next: Next,
    who?: string,
    target?: string,
    source?: string,
  ): Guide => ({
    step,
    next,
    scope,
    as: demo ? who : undefined,
    target,
    example: example(source),
  })
  if (reader.removed || !reader.joined) return owner ? route('member', 'owner') : wait
  if (!bill?.paid || held(bill)) return reviewer ? wait : route('billing', 'owner')

  // A locked answer may finish even when it consumed the final use. Current
  // membership, original funding, the source revision and license still matter.
  if (run) {
    if (run.score) {
      if (reviewer) return wait
      const r = reader.report
      const current = r && r.expires > now && r.at >= run.score.at && r.summary.graded > 0
      if (!owner)
        return current
          ? route(r.receipt ? 'received' : 'report', 'reader')
          : route('result', 'owner')
      const { usual, accept, minutes } = run.score
      return {
        ...route(
          current ? (r.receipt ? 'received' : 'report') : 'result',
          current && !r.receipt ? 'reader' : 'owner',
          current && !r.receipt ? reader.id : undefined,
          reader.id,
        ),
        outcome: {
          usual,
          confirmed: accept,
          difference: usual && accept ? run.minutes - minutes : null,
        },
      }
    }
    if (!grant || inspect(s, o, grant, now, true) !== 'Active')
      return reviewer ? wait : route('ended', 'owner')
    if (reviewer && (!run.response || grant.expert !== m.id)) return wait
    const next = run.response ? 'reviewer' : 'reader'
    return route(
      run.response ? 'grade' : 'answer',
      next,
      run.response ? grant.expert : reader.id,
      owner || m?.role === next ? run.id : undefined,
      grant.source,
    )
  }
  if (
    bill !== o.billing?.bills.find((b) => !b.voided) ||
    stage(bill, o, now) !== 'Active' ||
    !freshPayment(bill, now)
  )
    return reviewer ? wait : route('billing', 'owner')

  const byState = (state: string) =>
    grants.find((g) => inspect(s, o, g, now) === state && (!g.marketplace || g.listing))
  const active = byState('Active')
  const issue = byState('Ready to license')
  const pending = byState('Awaiting review')
  if (reviewer) {
    const own = grants.find((g) => g.expert === m.id && inspect(s, o, g, now) === 'Awaiting review')
    return own ? route('review', 'reviewer', own.expert, own.id, own.source) : wait
  }
  if (active) return route('test', 'reader', reader.id, undefined, active.source)
  if (!owner) return wait
  if (issue) return route('issue', 'owner', undefined, issue.id)
  if (pending) return route('review', 'reviewer', pending.expert, pending.id)
  if (!o.members.some((x) => qualified(x, scope, now))) return route('qualify', 'owner')
  const available = sources.filter(
    (c) =>
      eligible(c) &&
      !o.grants.some(
        (g) =>
          g.source === c.id &&
          !['Expired', 'Revoked', 'Returned', 'Limit reached'].includes(inspect(s, o, g, now)),
      ),
  )
  const preferred = available.find((c) => c.id === 'c0' || c.id === 'c1') ?? available[0]
  return preferred ? route('request', 'owner', undefined, preferred.id) : route('source', 'owner')
}
