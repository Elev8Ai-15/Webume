import type { SalesBook } from './sales.ts'
import type { Organization } from './partners.ts'
import { z } from 'zod'
import { draftFrom, narrative, pendingStory, followUp, type Story } from './stories.ts'
const s = (n = 160, min = 0) => z.string().trim().min(min).max(n)
const id = s(80, 1)
const basics = z.object({
  name: s(90, 1),
  title: s(130),
  location: s(120),
  summary: s(2200),
  skills: z.array(s(70, 1)).max(80),
})
const job = z.object({
  role: s(130, 1),
  company: s(140, 1),
  startDate: s(40),
  endDate: s(40),
  description: s(3500),
  responsibilities: z.array(s(600)).max(20),
  metrics: z.array(z.object({ value: s(80), label: s(160) })).max(15),
})
const card = z.object({
  title: s(110, 3),
  chapter: id,
  model: s(75),
  symptom: s(1200),
  clue: s(1200),
  cause: s(1200),
  evidence: s(1000),
  limits: s(1000),
  consent: z.boolean(),
})
export const command = z.discriminatedUnion('type', [
  z.object({ type: z.literal('profile'), data: basics }),
  z.object({ type: z.literal('chapter'), id: id.optional(), data: job }),
  z.object({ type: z.literal('removeChapter'), id }),
  z.object({ type: z.literal('import'), data: basics, chapters: z.array(job).max(40) }),
  z.object({
    type: z.literal('interviewDraft'),
    data: card.omit({ chapter: true, consent: true }),
    chapter: id.optional(),
    role: s(130, 1).optional(),
    company: s(140, 1).optional(),
    career: followUp.optional(),
  }),
  z.object({ type: z.literal('saveStory'), id, data: narrative }),
  z.object({ type: z.literal('includeStory'), id, permission: z.literal(true) }),
  z.object({ type: z.literal('hideStory'), id }),
  z.object({ type: z.literal('deleteStory'), id }),
  z.object({ type: z.literal('save'), id: id.optional(), data: card, submit: z.boolean() }),
  z.object({ type: z.literal('withdraw'), id }),
  z.object({ type: z.literal('discard'), id }),
  z.object({ type: z.literal('review'), id, accept: z.boolean(), note: s(750, 8) }),
  z.object({
    type: z.literal('match'),
    buyer: s(32, 1),
    ticket: s(48, 1),
    model: s(75, 1),
    query: s(1400, 6),
    baseline: s(700, 2),
    minutes: z.number().min(0).max(10000),
  }),
  z.object({
    type: z.literal('score'),
    id,
    note: s(800, 8),
    accept: z.boolean(),
    usual: z.boolean(),
    minutes: z.number().min(0).max(10000),
  }),
  z.object({
    type: z.literal('invite'),
    id,
    email: z.string().trim().toLowerCase().email().max(200),
  }),
  z.object({ type: z.literal('clear'), confirm: z.literal('CLEAR') }),
])
export type Command = z.infer<typeof command>
export type Profile = z.infer<typeof basics>
export type Chapter = z.infer<typeof job> & { id: string }
export type Input = z.infer<typeof card>
export type Case = Input & {
  id: string
  series: string
  version: number
  origin: string
  at: number
  status: 'Draft' | 'In review' | 'Approved' | 'Returned' | 'Withdrawn'
  note?: string
  reviewer?: string
}
export type Ticket = {
  id: string
  buyer: string
  ticket: string
  model: string
  query: string
  baseline: string
  minutes: number
  at: number
  match: string | null
  reason: string
  score?: {
    at: number
    accept: boolean
    note: string
    usual: boolean
    minutes: number
    reviewer: string
  }
}
export type Credit = { id: string; source: string; at: number; cents: number }
export type Studio = {
  sales?: SalesBook
  profile: Profile
  chapters: Chapter[]
  cases: Case[]
  stories: Story[]
  tickets: Ticket[]
  credits: Credit[]
  organizations: Organization[]
}
export type Mode = 'sample' | 'personal'
export function empty(name = ''): Studio {
  return {
    profile: { name, title: '', location: '', summary: '', skills: [] },
    chapters: [],
    cases: [],
    stories: [],
    tickets: [],
    credits: [],
    organizations: [],
  }
}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Problem(message)
}
export class Problem extends Error {}
export function profileExport(x: Studio) {
  const { skills, ...header } = x.profile
  return {
    basics: { ...header, tagline: '', email: '', phone: '', linkedin: '', website: '' },
    experience: x.chapters.map((c) => ({
      ...c,
      companyInfo: {
        website: '',
        domain: '',
        industry: '',
        location: '',
        size: '',
        description: '',
      },
      dayInLife: [],
    })),
    skills,
    achievements: [],
    certifications: [],
    education: [],
  }
}
export function readProfile(raw: unknown) {
  const p = z
    .object({
      basics: z.object({
        name: s(90, 1),
        title: s(130).default(''),
        location: s(120).default(''),
        summary: s(2200).default(''),
      }),
      skills: z.array(s(70, 1)).max(80).default([]),
      experience: z
        .array(
          job.extend({
            responsibilities: job.shape.responsibilities.default([]),
            metrics: job.shape.metrics.default([]),
            description: s(3500).default(''),
            startDate: s(40).default(''),
            endDate: s(40).default(''),
          }),
        )
        .max(40),
    })
    .parse(raw)
  return { data: { ...p.basics, skills: p.skills }, chapters: p.experience }
}
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '')
export function reviewGaps(c: Input) {
  const gaps: string[] = []
  if (!norm(c.model)) gaps.push('process or equipment')
  for (const [k, label] of [
    ['symptom', 'first observation'],
    ['clue', 'decisive clue'],
    ['cause', 'confirmed cause'],
    ['evidence', 'evidence reference'],
    ['limits', 'limits and exceptions'],
  ] as const)
    if (c[k].trim().length < 8) gaps.push(label)
  return gaps
}
// Non-diagnostic words cannot establish the distinct observation that costs a use.
const stopWords = new Set(
  'the and from with only same after this that when one have were was its their had has each for not before into both they all other are these across during followed around appeared another line lines any without did'.split(
    ' ',
  ),
)
const words = (s: string) =>
  new Set((s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !stopWords.has(w)))
// Fail conservatively on explicit contradictions. This is an English lexical
// check, not a general language model. Unclear cases should be reviewed manually.
function deniedWords(text: string) {
  const negative = new Set<string>()
  for (const part of text.split(/[.!?;\n]|\b(?:but|however|yet)\b/i)) {
    if (
      !/\b(?:no|nor|never|not|none|without|absent|negative for|ruled? out|excluded|false alarm|\w+n['’]t)\b/i.test(
        part,
      )
    )
      continue
    for (const w of words(part)) negative.add(w)
  }
  return negative
}
export function findMatch(cases: Case[], model: string, query: string) {
  const terms = words(query),
    denied = deniedWords(query)
  const ranked = cases
    .filter(
      (c) => c.status === 'Approved' && c.consent && norm(c.model) === norm(model) && norm(model),
    )
    .map((c) => {
      const symptom = words(c.symptom),
        clue = words(c.clue)
      const a = [...terms].filter((w) => symptom.has(w)),
        b = [...terms].filter((w) => clue.has(w) && !symptom.has(w))
      return { match: c.id, rank: a.length + 2 * b.length, a, b }
    })
    .filter((r) => r.a.length >= 2 && r.b.length >= 1)
    .sort((a, b) => b.rank - a.rank)
  const first = ranked[0]
  if (!first || ranked[1]?.rank === first.rank)
    return {
      match: null,
      reason: first
        ? 'Two cases tie. Refer for human review.'
        : 'No supported match. Check the model, symptom and distinguishing clue.',
    }
  if ([...first.a, ...first.b].some((w) => denied.has(w)))
    return { match: null, reason: 'The observations may conflict. Refer for human review.' }
  return {
    match: first.match,
    reason: 'Shared observations: ' + [...first.a, ...first.b].slice(0, 8).join(', '),
  }
}
export function transition(
  prev: Studio,
  raw: unknown,
  ctx: { mode: Mode; reviewer?: string; now?: number },
): Studio {
  const cmd = command.parse(raw),
    x = structuredClone(prev),
    now = ctx.now ?? Date.now(),
    uid = () => crypto.randomUUID()
  x.stories ??= []
  x.organizations ??= []
  const lookup = (v: string) => x.cases.find((c) => c.id === v)
  const reviewName = ctx.mode === 'sample' ? 'Sample reviewer' : ctx.reviewer
  switch (cmd.type) {
    case 'clear':
      return ctx.mode === 'sample' ? sample() : empty()
    case 'profile':
      x.profile = cmd.data
      break
    case 'import':
      x.profile = cmd.data
      for (const j of cmd.chapters)
        if (
          !x.chapters.some(
            (c) =>
              [c.role, c.company, c.startDate].join('|').toLowerCase() ===
              [j.role, j.company, j.startDate].join('|').toLowerCase(),
          )
        )
          x.chapters.push({ ...j, id: uid() })
      break
    case 'chapter': {
      if (cmd.id) {
        const c = x.chapters.find((c) => c.id === cmd.id)
        check(c, 'Unknown chapter.')
        Object.assign(c, cmd.data)
      } else x.chapters.unshift({ ...cmd.data, id: uid() })
      break
    }
    case 'removeChapter':
      check(
        !x.cases.some((c) => c.chapter === cmd.id && c.status !== 'Withdrawn'),
        'Keep the chapter while it has active cases. Withdraw them or discard drafts first.',
      )
      x.chapters = x.chapters.filter((j) => j.id !== cmd.id)
      break
    case 'interviewDraft': {
      let chapter = cmd.chapter
      if (!chapter) {
        check(cmd.role && cmd.company, 'Add a role and company or choose a career chapter.')
        check(
          !x.chapters.some(
            (j) =>
              j.role.toLowerCase() === cmd.role!.toLowerCase() &&
              j.company.toLowerCase() === cmd.company!.toLowerCase(),
          ),
          'Choose the existing role in your list.',
        )
        chapter = uid()
        x.chapters.unshift({
          id: chapter,
          role: cmd.role,
          company: cmd.company,
          startDate: '',
          endDate: '',
          description: '',
          metrics: [],
          responsibilities: [],
        })
      }
      const saved = transition(
        x,
        { type: 'save', data: { ...cmd.data, chapter, consent: false }, submit: false },
        { ...ctx, now },
      )
      if (!cmd.career) return saved
      const created = saved.cases[0]
      return transition(
        saved,
        { type: 'saveStory', id: created.id, data: draftFrom(created, cmd.career) },
        { ...ctx, now },
      )
    }
    case 'saveStory': {
      const source = lookup(cmd.id)
      check(
        source && source.status !== 'Withdrawn' && x.chapters.some((j) => j.id === source.chapter),
        'Choose an active case with a career chapter.',
      )
      x.stories = [
        { id: source.id, chapter: source.chapter, content: cmd.data, included: false, at: now },
        ...x.stories.filter((s) => s.id !== source.id),
      ]
      break
    }
    case 'includeStory': {
      const story = x.stories.find((s) => s.id === cmd.id)
      const source = lookup(cmd.id)
      check(
        story &&
          source &&
          source.status !== 'Withdrawn' &&
          story.chapter === source.chapter &&
          x.chapters.some((j) => j.id === story.chapter),
        'This story needs a current source.',
      )
      check(!pendingStory(story.content).length, 'Complete the four parts of the story first.')
      story.included = true
      story.at = now
      break
    }
    case 'hideStory':
    case 'deleteStory': {
      const story = x.stories.find((s) => s.id === cmd.id)
      check(story, 'Story not found.')
      if (cmd.type === 'hideStory') {
        story.included = false
        story.at = now
      } else x.stories = x.stories.filter((s) => s.id !== cmd.id)
      break
    }
    case 'save': {
      const j = x.chapters.find((j) => j.id === cmd.data.chapter)
      check(j, 'Select a career chapter first.')
      const old = cmd.id ? lookup(cmd.id) : undefined
      if (cmd.id)
        check(
          old && ['Returned', 'Draft'].includes(old.status),
          'Only a draft or returned case can be edited.',
        )
      if (cmd.submit) {
        check(cmd.data.consent, 'Confirm permission to share this revision for review.')
        check(
          reviewGaps(cmd.data).length === 0,
          'Include a model and at least eight characters for each observation, clue, cause, source and limitation.',
        )
      }
      const newId = old?.status === 'Draft' ? old.id : uid()
      if (old?.status === 'Returned') old.status = 'Withdrawn'
      const fresh: Case = {
        ...cmd.data,
        id: newId,
        series: old?.series ?? newId,
        version: old ? old.version + (newId === old.id ? 0 : 1) : 1,
        at: now,
        origin: j.role + ' · ' + j.company,
        status: cmd.submit ? 'In review' : 'Draft',
      }
      if (old) {
        const story = x.stories.find((s) => s.id === old.id)
        if (story) {
          story.id = newId
          story.chapter = j.id
          story.included = false
        }
      }
      x.cases = [fresh, ...x.cases.filter((c) => c.id !== newId)]
      break
    }
    case 'discard':
      check(lookup(cmd.id)?.status === 'Draft', 'Only a draft may be discarded.')
      x.stories = x.stories.filter((s) => s.id !== cmd.id)
      x.cases = x.cases.filter((c) => c.id !== cmd.id)
      break
    case 'withdraw': {
      const c = lookup(cmd.id)
      check(c && c.status !== 'Draft' && c.status !== 'Withdrawn', 'Invalid withdrawal.')
      const story = x.stories.find((s) => s.id === c.id)
      if (story) story.included = false
      c.status = 'Withdrawn'
      c.at = now
      break
    }
    case 'review': {
      check(reviewName, 'A different signed-in reviewer must decide this case.')
      const c = lookup(cmd.id)
      check(c?.status === 'In review' && c.consent, 'This version is no longer reviewable.')
      c.status = cmd.accept ? 'Approved' : 'Returned'
      c.reviewer = reviewName
      c.note = cmd.note
      c.at = now
      break
    }
    case 'match': {
      check(
        norm(cmd.buyer) && norm(cmd.ticket),
        'Enter a buyer and ticket code using letters or digits.',
      )
      check(
        !x.tickets.some(
          (t) => norm(t.ticket) === norm(cmd.ticket) && norm(t.buyer) === norm(cmd.buyer),
        ),
        'This buyer and ticket have already been recorded.',
      )
      x.tickets.unshift({
        ticket: cmd.ticket,
        buyer: cmd.buyer,
        model: cmd.model,
        query: cmd.query,
        minutes: cmd.minutes,
        baseline: cmd.baseline,
        id: uid(),
        at: now,
        ...findMatch(x.cases, cmd.model, cmd.query),
      })
      break
    }
    case 'score': {
      check(reviewName, 'A different signed-in reviewer must verify this result.')
      const t = x.tickets.find((t) => t.id === cmd.id)
      check(t && !t.score, 'This ticket is absent or already scored.')
      const c = t.match ? lookup(t.match) : undefined
      if (cmd.accept) {
        check(
          c?.status === 'Approved' && c.consent,
          'Only an active approved match can earn a test credit.',
        )
        check(!x.credits.some((v) => v.id === t.id), 'Already credited.')
        x.credits.unshift({ id: t.id, source: c.id, cents: 2500, at: now })
      }
      t.score = {
        accept: cmd.accept,
        note: cmd.note,
        at: now,
        minutes: cmd.minutes,
        usual: cmd.usual,
        reviewer: reviewName,
      }
      break
    }
    case 'invite':
      check(
        ctx.mode === 'personal' &&
          (lookup(cmd.id)?.status === 'In review' ||
            x.tickets.some(
              (t) =>
                t.id === cmd.id &&
                !t.score &&
                (!t.match ||
                  x.cases.some((c) => c.id === t.match && c.status === 'Approved' && c.consent)),
            )),
        'Only open personal reviews may be assigned.',
      )
      break
  }
  check(
    x.chapters.length <= 40 && x.cases.length <= 100 && x.tickets.length <= 120,
    'Pilot capacity reached. Export your records before expanding the trial.',
  )
  check(JSON.stringify(x).length < 600000, 'Pilot storage limit reached. Export your workspace.')
  return x
}
export function sample(): Studio {
  const x = empty('Jordan Taylor')
  x.profile = {
    name: 'Jordan Taylor',
    title: 'Operations & Service Director',
    location: 'Portland, OR',
    summary:
      'I help service teams see patterns in recurring problems and pass practical knowledge from one shift to the next.',
    skills: ['Team development', 'Field service', 'Operations', 'Quality control'],
  }
  x.chapters = [
    [
      'Operations Director',
      'Meridian Packaging',
      '2017',
      'Present',
      'Led regional packaging operations and a cross-site service program.',
      '12',
      'sites',
    ],
    [
      'Regional Manager',
      'Cedar Retail Group',
      '2006',
      '2017',
      'Built store leadership teams and improved inventory handoffs.',
      '8',
      'stores',
    ],
    [
      'Service Lead',
      'Northline Systems',
      '1996',
      '2006',
      'Taught new technicians how to document repeat service calls.',
      '18',
      'technicians',
    ],
  ].map(([role, company, startDate, endDate, description, value, label], i) => ({
    id: 'j' + i,
    role,
    company,
    startDate,
    endDate,
    description,
    responsibilities: [],
    metrics: [{ value, label }],
  }))
  const rows = [
    [
      'Catching a carton seal failure',
      'Atlas 40',
      'Carton seams split on a single shift',
      'Creases followed the supplier batch across lines',
      'Packaging variation in a single lot',
      'Anonymized lot comparison A-19',
      'Only for matching stock and line configuration.',
      'Approved',
      0,
    ],
    [
      'Reducing inventory variance',
      'Cycle count',
      'Weekly stock counts drifted at closing',
      'Transfers appeared twice near midnight',
      'Duplicate transfer records during shift overlap',
      'Count reconciliation R-17',
      'Exclude stores with outstanding returns.',
      'In review',
      1,
    ],
    [
      'Coaching new shift leads',
      'Handoffs',
      'New leads missed repeat requests',
      'Notes lacked a named owner after handoff',
      'The shift handoff had no assigned follow-up',
      '',
      '',
      'Draft',
      1,
    ],
    [
      'Tracing a label alignment issue',
      'Axis 8',
      'Labels drifted during long runs',
      'Roll changes coincided with a new stock code',
      'Stock dimensions differed between lots',
      'Stock comparison S-11',
      'Only applies to the documented label family.',
      'Approved',
      2,
    ],
    [
      'Shortening store opening delays',
      'Open checklist',
      'Daily opening delayed by late signoffs',
      'Same approvals waited for a single manager',
      'No delegate was available during overlap',
      'Schedule log O-14',
      'Requires comparable opening roles.',
      'Approved',
      1,
    ],
    [
      'Finding repeat packing errors',
      'Atlas 40',
      'Wrong inserts in sealed orders',
      'Mistakes clustered around revised print runs',
      'Two leaflet versions shared a bin label',
      'Review of packing slips H-07',
      'Exclude mixed kit orders.',
      'Approved',
      0,
    ],
  ] as const
  const day = 86400000,
    now = Date.UTC(2026, 11, 18, 15)
  x.cases = rows.map(([title, model, symptom, clue, cause, evidence, limits, status, i], k) => ({
    id: 'c' + k,
    series: 'c' + k,
    chapter: 'j' + i,
    origin: x.chapters[i].role + ' · ' + x.chapters[i].company,
    title,
    model,
    symptom,
    clue,
    cause,
    evidence,
    limits,
    status,
    at: now - day * (k + 1),
    consent: status !== 'Draft',
    version: 1,
    ...(status === 'Approved'
      ? {
          note: 'Supporting records and limits reviewed in sample data.',
          reviewer: 'Sample reviewer',
        }
      : {}),
  }))
  x.stories = [
    {
      id: 'c1',
      chapter: 'j1',
      at: now,
      included: false,
      content: {
        headline: 'The midnight inventory gap',
        situation:
          'Our stock counts drifted at closing, even on nights when the floor team had checked every shelf.',
        insight:
          'Transfers appeared twice near midnight, right as one shift handed the count to the next.',
        action:
          'I compared transfer times across shifts and asked both leads to walk me through the same handoff.',
        result:
          'We identified the duplicate entries and gave one shift responsibility for recording each transfer.',
        skills: ['Inventory control', 'Reconciliation'],
      },
    },
  ]
  for (const [i, k] of [0, 3, 4, 0, 5, 3, 0, 4].entries()) {
    const c = x.cases[k],
      at = now - day * [0, 2, 3, 5, 7, 9, 12, 16][i]
    c.at = Math.min(c.at, at - day)
    const t = {
      id: 't' + i,
      buyer: ['Solace', 'Harbor', 'Summit'][i % 3],
      ticket: 'W-' + (421 - i),
      model: c.model,
      query: c.symptom + '. ' + c.clue,
      at: at - 600000,
      baseline: 'Normal review of handoff notes',
      minutes: 19,
      match: c.id,
      reason: 'Sample record with matching clue',
      score: {
        at,
        accept: true,
        note: 'Fictional holdout matched the documented cause.',
        minutes: 8,
        usual: i % 2 === 0,
        reviewer: 'Sample reviewer',
      },
    }
    x.tickets.push(t)
    x.credits.push({ id: t.id, at, source: c.id, cents: 2500 })
  }
  return x
}

export function comparison(tickets: Ticket[]) {
  const reviewed = tickets.filter((t) => t.score),
    pairs = reviewed.filter((t) => t.score!.usual && t.score!.accept)
  const median = (numbers: number[]) => {
    if (!numbers.length) return null
    const s = numbers.sort((a, b) => a - b),
      mid = Math.floor(s.length / 2)
    return (s.length % 2 ? s[mid] : (s[mid] + s[mid - 1]) / 2).toFixed(1)
  }
  const buyers = new Map<string, Set<string>>()
  for (const t of reviewed)
    if (t.score?.accept && t.match) {
      if (!buyers.has(t.match)) buyers.set(t.match, new Set())
      buyers.get(t.match)!.add(norm(t.buyer))
    }
  return {
    paired: pairs.length,
    usual: median(pairs.map((t) => t.minutes)),
    assisted: median(pairs.map((t) => t.score!.minutes)),
    repeated: [...buyers.values()].filter((orgs) => orgs.size > 1).length,
  }
}
