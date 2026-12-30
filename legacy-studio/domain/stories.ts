import { z } from 'zod'
import type { Case, Mode, Studio, Chapter } from './studio.ts'

// Kept separate from case evidence, reviewer notes, employer identity and the ledger.
const field = (max: number) => z.string().trim().max(max)
export const followUp = z.object({ action: field(1200), result: field(1200) })
export const narrative = followUp.extend({
  headline: field(110).min(3),
  situation: field(1200),
  insight: field(1200),
  skills: z
    .array(field(70).min(1))
    .max(6)
    .refine(
      (values) => new Set(values.map((v) => v.toLowerCase())).size === values.length,
      'Choose each skill once.',
    ),
})
export type Narrative = z.infer<typeof narrative>
export type Story = {
  id: string
  chapter: string
  at: number
  included: boolean
  content: Narrative
}
export function draftFrom(
  c: Case,
  answers: z.infer<typeof followUp> = { action: '', result: '' },
): Narrative {
  return {
    headline: c.title,
    situation: c.symptom,
    insight: c.clue,
    action: answers.action,
    result: answers.result,
    skills: [],
  }
}
export const storyUrl = (mode: Mode, id?: string) =>
  '/stories?mode=' + mode + (id ? '#' + encodeURIComponent(id) : '')
export const storySteps = [
  ['situation', 'The situation', 'What was happening?'],
  ['insight', 'What I noticed', 'What did you see that others missed?'],
  ['action', 'What I did', 'What did you personally change, try or decide?'],
  [
    'result',
    'What changed',
    'What did you observe afterward? Use a number only if you can support it.',
  ],
] as const
export function pendingStory(n: Narrative) {
  return storySteps.filter(([key]) => n[key].trim().length < 8).map(([, label]) => label)
}
const hints: [string, RegExp][] = [
  ['Inventory control', /inventory|stock|cycle count|shel(?:f|ves)|warehouse/i],
  ['Reconciliation', /reconcil|variance|double.?count|duplicate|counted twice|twice near/i],
  ['Team development', /coach|mentor|training|trained|new hires|new leads/i],
  ['Quality control', /defect|inspect|quality|carton|label|batch|lot\b|packaging/i],
  ['Process improvement', /process|handoff|delay|checklist|procedur|workflow|shift/i],
  ['Data analysis', /pattern|compar|analys|trend|report|record|data\b|ledger/i],
  [
    'Cross-functional leadership',
    /cross[- ](?:team|site|functional)|across (?:stores|sites|teams|departments)/i,
  ],
  ['Customer service', /customer|guest|complaint|client/i],
  ['Operations', /operation|store|retail|supplier|shift|production/i],
  ['Troubleshooting', /fault|diagnos|error|issue|failure|problem|repair/i],
]
export function skillIdeas(n: Narrative, profile: string[]) {
  const text = [n.headline, n.situation, n.insight, n.action, n.result].join(' ')
  const seen = new Set(n.skills.map((x) => x.toLowerCase()))
  return [...hints.filter(([, rx]) => rx.test(text)).map(([label]) => label), ...profile]
    .filter((v) => {
      const key = v.trim().toLowerCase()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 6)
}
// An allow-list for the read-only employer page. IDs and provenance stay in the studio.
export function approvedStories(db: Studio, chapter: string) {
  if (!db.chapters.some((j) => j.id === chapter)) return []
  return (db.stories || [])
    .filter(
      (s) =>
        s.included &&
        s.chapter === chapter &&
        db.cases.some((c) => c.chapter === chapter && c.id === s.id && c.status !== 'Withdrawn'),
    )
    .sort((a, b) => b.at - a.at)
    .map((s) => ({ id: s.id, content: narrative.parse(s.content) }))
    .filter((s) => pendingStory(s.content).length === 0)
}

export function employerStories(db: Studio, chapter: string): Narrative[] {
  return approvedStories(db, chapter).map((s) => s.content)
}

export function publicRole(j: Chapter) {
  return {
    role: j.role,
    company: j.company,
    startDate: j.startDate,
    endDate: j.endDate,
    description: j.description,
    responsibilities: j.responsibilities,
    metrics: j.metrics.map(({ value, label }) => ({ value, label })),
  }
}
export function careerSource(db: Studio) {
  const { name, title, location, summary, skills } = db.profile
  return {
    profile: { name, title, location, summary, skills },
    chapters: db.chapters.map((j) => ({
      id: j.id,
      ...publicRole(j),
      stories: approvedStories(db, j.id),
    })),
  }
}
export function employerCopy(db: Studio) {
  const { profile, chapters } = careerSource(db)
  return {
    profile,
    chapters: chapters.map((j) => ({
      ...publicRole(j),
      stories: j.stories.map((s) => s.content),
    })),
  }
}
export type EmployerCopy = ReturnType<typeof employerCopy>
