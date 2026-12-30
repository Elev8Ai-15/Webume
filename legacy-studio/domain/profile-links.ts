import { z } from 'zod'
import { careerSource, publicRole, type EmployerCopy } from './stories.ts'
import type { Studio } from './studio.ts'

const ids = z
  .array(z.string().min(1).max(80))
  .max(100)
  .refine((a) => new Set(a).size === a.length)
export const selection = z
  .object({
    roles: ids.refine((a) => a.length > 0),
    stories: ids,
    title: z.boolean(),
    location: z.boolean(),
    summary: z.boolean(),
    skills: z.boolean(),
    concierge: z.boolean().optional(),
  })
  .strict()
export type Selection = z.infer<typeof selection>
export type Source = ReturnType<typeof careerSource>
export type LinkInfo = {
  token: string
  path?: string
  recipient: string
  expires: number
  roles: number
  insights?: boolean
  concierge?: boolean
}
export type Desk = { source: Source; links: LinkInfo[]; version: number }
export type Shared = {
  copy: EmployerCopy
  expires: number
  concierge?: boolean
  activityEpoch?: string
}
export const prefix = 'career:'
export const pathName = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const routeName = z
  .string()
  .max(53)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{16}$/)
export function suggestedName(name: string) {
  return (
    name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 36)
      .replace(/^-+|-+$/g, '') || 'career'
  )
}
export const profileUrl = (link: LinkInfo) =>
  link.path ? '/p/' + link.path : sharedPath(link.token)
export function pastedPath(raw: string, origin: string) {
  try {
    const url = new URL(raw.trim(), origin)
    if (
      url.origin !== origin ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !url.pathname.startsWith('/p/')
    )
      return null
    const path = routeName.safeParse(url.pathname.slice(3))
    return path.success ? path.data : null
  } catch {
    return null
  }
}
export const sharedPath = (token: string) => '/employer?view=shared#' + token
export function initialSelection(source: Source): Selection {
  const jobs = source.chapters.slice(0, 100)
  return {
    roles: jobs.map((c) => c.id),
    stories: jobs.flatMap((c) => c.stories.map((s) => s.id)).slice(0, 100),
    title: true,
    location: false,
    summary: true,
    skills: true,
    concierge: true,
  }
}
// The same projection drives preview, issuance, invalidation and recipient reads.
// Select by stable IDs. Never adopt a new chapter or story into an existing link.
export function project({ profile: p, chapters }: Source, s: Selection): EmployerCopy {
  const roles = new Set(s.roles),
    stories = new Set(s.stories)
  return {
    profile: {
      name: p.name,
      title: s.title ? p.title : '',
      location: s.location ? p.location : '',
      summary: s.summary ? p.summary : '',
      skills: s.skills ? p.skills : [],
    },
    chapters: chapters
      .filter((j) => roles.has(j.id))
      .map((j) => ({
        ...publicRole(j),
        stories: j.stories.filter((n) => stories.has(n.id)).map((n) => n.content),
      })),
  }
}
export function approvedCopy(source: Source, s: Selection) {
  const copy = project(source, s)
  if (
    !copy.profile.name.trim() ||
    !copy.chapters.length ||
    copy.chapters.length !== s.roles.length ||
    copy.chapters.reduce((sum, j) => sum + j.stories.length, 0) !== s.stories.length
  )
    return null
  return copy
}
export function parseTarget(target: string) {
  if (!target.startsWith(prefix)) return null
  try {
    return selection.parse(JSON.parse(target.slice(prefix.length)))
  } catch {
    return null
  }
}
// Revoke permanently in the same transaction as the edit, even if later undone.
export function invalidated(
  old: Studio,
  next: Studio,
  grants: { target: string; token: string }[],
) {
  if (!grants.length) return []
  const before = careerSource(old),
    after = careerSource(next)
  return grants
    .filter(({ target }) => {
      const s = parseTarget(target)
      if (!s) return true
      const current = approvedCopy(after, s)
      return !current || JSON.stringify(approvedCopy(before, s)) !== JSON.stringify(current)
    })
    .map((g) => g.token)
}
