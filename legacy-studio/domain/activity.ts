import { skillMap } from './career-guide.ts'
import type { EmployerCopy } from './stories.ts'

export type Interest = { kind: 'role' | 'skill'; index: number }
export type Visit = { id: string; day: string; role: number[]; skill: number[] }
export type Activity = { epoch: string; visits: Visit[] }
export type Count = { name: string; count: number }
type Totals = { visits: number; explored: number; days: Count[]; roles: Count[]; skills: Count[] }
export type LinkReport = Totals & { path: string; recipient: string; expires: number }
export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const dayMs = 86400000

function rank(items: Count[]) {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item.name, (counts.get(item.name) ?? 0) + item.count)
  return Array.from(counts, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  )
}

export function combine(reports: Totals[]): Totals {
  return {
    visits: reports.reduce((n, r) => n + r.visits, 0),
    explored: reports.reduce((n, r) => n + r.explored, 0),
    days: rank(reports.flatMap((r) => r.days)),
    roles: rank(reports.flatMap((r) => r.roles)),
    skills: rank(reports.flatMap((r) => r.skills)),
  }
}

// Resolve positions against the same, immutable projection the reader explored.
// Only aggregate counts leave the server. A visit contributes at most once per label.
export function totals(copy: EmployerCopy, visits: Visit[]): Totals {
  const roles = copy.chapters.map((r) => r.role + ' · ' + r.company)
  const skills = skillMap(copy).map((s) => s.name)
  function counts(names: (string | undefined)[]) {
    return Array.from(new Set(names.filter((n): n is string => !!n)), (name) => ({
      name,
      count: 1,
    }))
  }
  return combine(
    visits.map((v) => ({
      visits: 1,
      explored: v.role.length || v.skill.length ? 1 : 0,
      days: [{ name: v.day, count: 1 }],
      roles: counts(v.role.map((i) => roles[i])),
      skills: counts(v.skill.map((i) => skills[i])),
    })),
  )
}

// Fictional examples, never combined with the candidate's records.
export function sampleReports(copy: EmployerCopy, now: number): LinkReport[] {
  const selectable = skillMap(copy).flatMap((s, i) => (s.roles.length ? [i] : []))
  return ['hiring@north.example', 'talent@west.example', 'team@east.example'].map(
    (recipient, k) => {
      const visits = Array.from({ length: [6, 4, 2][k] }, (_, i) => {
        const day = utcDay(now - ([0, 1, 1, 3, 5, 6][i] + k) * dayMs)
        const role = copy.chapters.length && i !== 2 ? [(i + k) % copy.chapters.length] : []
        const skill =
          selectable.length && i !== 2 ? [selectable[(i + k) % Math.min(2, selectable.length)]] : []
        return { id: 'example', day, role, skill }
      })
      return {
        recipient,
        path: 'sample-' + (k + 1),
        expires: now + dayMs * (7 + k),
        ...totals(copy, visits),
      }
    },
  )
}
