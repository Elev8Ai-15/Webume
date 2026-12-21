import { orgCases } from './contributions.ts'
import type { Case, Studio } from './studio.ts'
import type { Grant, Member, Organization } from './partners.ts'
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
export function eligible(c?: Case) {
  return c?.consent && ['In review', 'Approved'].includes(c.status)
}
export function qualified(m: Member | undefined, model: string, now: number) {
  return !!(
    m &&
    m.joined &&
    !m.removed &&
    m.role === 'reviewer' &&
    m.qualification &&
    m.qualification.until > now &&
    norm(m.qualification.scope) === norm(model)
  )
}
export function inspect(s: Studio, o: Organization, g: Grant, now: number, existing = false) {
  const c = orgCases(s, o).find((c) => c.id === g.source && c.version === g.revision)
  if (g.revoked) return 'Revoked'
  if (!c || !eligible(c)) return 'Source unavailable'
  if (g.decision && !g.decision.accept) return 'Returned'
  if (g.license && g.license.until <= now) return 'Expired'
  if (
    !qualified(
      o.members.find((m) => m.id === g.expert),
      c.model,
      now,
    )
  )
    return 'Expert unavailable'
  if (o.paused) return 'Paused'
  if (!g.decision) return 'Awaiting review'
  if (c.status !== 'Approved') return 'Source unavailable'
  if (!g.license) return 'Ready to license'
  if (!existing && g.license.used >= g.license.limit) return 'Limit reached'
  return 'Active'
}
