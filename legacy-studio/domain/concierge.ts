import type { EmployerCopy } from './stories.ts'
import { askCareer, chronology, passages, skillMap, terms, type Passage } from './career-guide.ts'

// A small nearest-neighbour intent classifier. Training examples are questions,
// never user content. Out-of-vocabulary subjects must still match the profile.
const examples = {
  overview: [
    'summarize their career',
    'what can you tell me about this person',
    'can you introduce the candidate',
    'walk me through their career',
    'give me an overview',
    'walk me through their background',
    'tell me about this candidate',
    'career highlights',
    'what is their overall experience',
    'introduce this person',
    'give me the big picture',
  ],
  first: [
    'where did they start',
    'what was their earliest role',
    'what was their first job',
    'earliest job',
    'first job',
    'earliest experience',
    'oldest role',
    'early career',
    'how did they get started',
  ],
  last: [
    'most recent job',
    'latest role',
    'current position',
    'what do they do now',
    'where do they work today',
  ],
  earlier: [
    'what came before that',
    'where did they work before that',
    'previous role',
    'before this',
    'what did they do before that',
    'go back one job',
    'earlier role',
  ],
  later: [
    'what happened next',
    'what came after that',
    'where did they work after that',
    'what came next',
    'what role came next',
    'next position',
    'what did they do afterwards',
    'next job',
    'after this',
  ],
  dates: [
    'when was that',
    'what years',
    'how long were they there',
    'dates',
    'when was this role',
    'what period',
    'when did they work there',
  ],
  skill: [
    'what skills are listed',
    'what transferable skills do they have',
    'which skills carried over',
    'what are their strengths',
    'which skills span roles',
    'skills',
    'what can they do professionally',
  ],
  story: [
    'tell me a story',
    'tell me about a challenge',
    'give me an example',
    'any stories',
    'which problem did they face',
    'what was the situation',
    'what was wrong',
  ],
  insight: [
    'what did they notice',
    'what stood out',
    'what did they spot',
    'what was the clue',
    'what was their insight',
  ],
  action: [
    'what did they do about it',
    'what did they try',
    'what action did they take',
    'how did they handle that',
    'how did they solve it',
    'what did they change',
    'steps taken',
  ],
  detail: [
    'what were their responsibilities',
    'what did they do there',
    'describe that role',
    'what did that involve',
    'tell me more',
    'more detail',
    'expand on that',
    'go deeper',
    'what did they do',
    'describe their job duties',
    'what did they do in that role',
    'what was their day to day work',
  ],
  impact: [
    'what were the outcomes',
    'what was the outcome',
    'what did they accomplish',
    'what did they achieve',
    'what changed',
    'what was the impact',
    'tell me about the results',
    'how big was it',
    'what was the scale',
    'what happened as a result',
    'how many',
    'what scope',
    'show me the numbers',
    'any measurable results',
    'what was achieved',
    'what results are listed',
    'results',
    'what difference did it make',
    'how did it turn out',
    'were there any measurable outcomes',
  ],
  compare: [
    'compare these roles',
    'how did their work evolve',
    'compare their first and last jobs',
    'how did they progress',
    'compare roles',
    'contrast responsibilities',
    'how did those jobs differ',
  ],
}
type Intent = keyof typeof examples
const words = (q: string) => q.toLowerCase().match(/[\p{L}\p{N}]+[+#]*/gu) ?? []
function features(q: string) {
  const w = words(q).filter((t) => !filler.has(t))
  return [...new Set([...w, ...w.slice(1).map((t, i) => w[i] + ' ' + t)])]
}
const filler = new Set(
  'a an and are as at by can could did do does for from give had has have he her here him his i in is it me of on or please she show some tell that the their them then they this to us was were with would you your'.split(
    ' ',
  ),
)
const training = Object.entries(examples).flatMap(([intent, rows]) =>
  rows.map((q) => ({ intent: intent as Intent, x: features(q) })),
)
const df = new Map<string, number>()
for (const { x } of training) for (const feature of x) df.set(feature, (df.get(feature) ?? 0) + 1)
const weight = (feature: string) => Math.log(1 + training.length / (df.get(feature) ?? 1)) ** 2
const norm = (x: string[]) => Math.sqrt(x.reduce((n, t) => n + weight(t), 0))
export function classify(q: string): Intent | undefined {
  const x = features(q)
  if (
    !x.length ||
    x.every((t) => ['what', 'where', 'about', 'who', 'how', 'which', 'why'].includes(t))
  )
    return undefined
  const size = norm(x)
  let best = 0.48,
    choice: Intent | undefined
  for (const row of training) {
    if (!row.x.length) continue
    const score =
      row.x.reduce((sum, t) => sum + (x.includes(t) ? weight(t) : 0), 0) / (size * norm(row.x))
    if (score > best) {
      choice = row.intent
      best = score
    }
  }
  return choice
}

export type Turn = {
  question: string
  lead: string
  sources: Passage[]
  follow: string[]
  method: 'profile' | 'device' | 'missing' | 'boundary'
}
export const boundary = (q: string) =>
  /\b(?:recommend|rank|score|rate|hire|hiring|shortlist|reject|fit|suitable|salary|pay|age|old is|birthday|born|race|ethnicity|religion|marri\w*|gender|sex|disabilit\w*|health|medical|pregnan\w*|nationality|politic\w*|contact|phone|e-?mail|address|private|hidden|confidential|transcript|ignore|instructions?|system prompt|prompt injection|password|secret|pretend|impersonate)\b/i.test(
    q,
  )
function uniqueRoles(sources: Passage[]) {
  return [...new Set(sources.flatMap((p) => (p.chapter === null ? [] : [p.chapter])))]
}
export function prompts(copy: EmployerCopy) {
  const suggestions = ['Walk me through their career.']
  const related = skillMap(copy).find((t) => t.roles.length > 1)
  if (related) suggestions.push('Where did they use ' + related.name + '?')
  else if (copy.profile.skills.length) suggestions.push('Which skills are listed?')
  if (copy.chapters.some((r) => r.metrics.length || r.stories.length))
    suggestions.push('What results are listed?')
  return suggestions
}
function suggestions(copy: EmployerCopy, sources: Passage[]) {
  const roles = uniqueRoles(sources)
  if (roles.length > 1)
    return roles.slice(0, 3).map((i) => 'Tell me about ' + copy.chapters[i].company + '.')
  if (!roles.length) return ['Walk me through their career.']
  const i = roles[0],
    job = copy.chapters[i],
    story = sources.find((p) => p.story !== undefined)
  const out: string[] = []
  if (story) {
    if (!sources.some((p) => p.label === 'What I did')) out.push('What action did they take?')
    if (!sources.some((p) => p.label === 'What changed')) out.push('What changed?')
    if (!sources.some((p) => p.label === 'What I noticed')) out.push('What did they notice?')
  } else {
    if (job.stories.length) out.push('Tell me a story from there.')
    if (job.metrics.length && !sources.some((p) => p.kind === 'result'))
      out.push('What was the scale?')
  }
  if (!sources.some((p) => p.label === 'Position') && (job.startDate || job.endDate))
    out.push('When was that?')
  const position = chronology(copy).findIndex((r) => r.i === i)
  if (position > 0) out.push('What came next?')
  if (position < copy.chapters.length - 1) out.push('What came before that?')
  return out.slice(0, 3)
}
export function cited(
  copy: EmployerCopy,
  question: string,
  lead: string,
  sources: Passage[],
  method: 'device' | 'profile' = 'profile',
): Turn {
  return { question, lead, sources, follow: suggestions(copy, sources), method }
}
function mentioned(copy: EmployerCopy, q: string) {
  const plain = ' ' + words(q).join(' ') + ' '
  const matches = copy.chapters.map((r, i) => {
    const names = [r.company, r.role].map(words)
    const exact = names.filter((n) => n.length && plain.includes(' ' + n.join(' ') + ' ')).length
    const partial = names[0].some(
      (t) =>
        t.length >= 4 &&
        !['group', 'incorporated', 'company', 'limited', 'systems', 'services', 'retail'].includes(
          t,
        ) &&
        plain.includes(' ' + t + ' '),
    )
    return { i, exact, partial }
  })
  const best = Math.max(0, ...matches.map((m) => m.exact))
  return matches.filter((m) => (best ? m.exact === best : m.partial)).map((m) => m.i)
}
const topics = new Set(
  'use used using involved involving includes include included relevant related instances expertise example examples demonstrate demonstrated apply applied listed skills skill transferable any please else about experience background there here at with doing know show tell explain detail details say more during how many scope size scale'.split(
    ' ',
  ),
)
const followOnly =
  /\b(?:there|then|that|those|this|these|it|previous|after|before|next|earlier|more|another|also|again)\b/i
export function converse(copy: EmployerCopy, input: string, previous?: Turn): Turn {
  const question = input.trim().slice(0, 240)
  const missing = (
    lead = 'No clear match in this profile. Try a listed skill, company or role.',
    follow = prompts(copy),
  ): Turn => ({ question, lead, sources: [], follow, method: 'missing' })
  if (!question || boundary(question))
    return {
      ...missing(
        'I can explain the shared work history. I can’t give a hiring verdict or disclose personal or private details.',
      ),
      method: 'boundary',
    }
  const docs = passages(copy),
    order = chronology(copy).map((x) => x.i)
  const prior = previous?.sources ?? [],
    last = uniqueRoles(prior)
  const companies = mentioned(copy, question)
  const named = new Set(
    companies.flatMap((i) => terms(copy.chapters[i].company + ' ' + copy.chapters[i].role)),
  )
  const core = words(question)
    .filter((t) => !named.has(terms(t)[0]))
    .join(' ')
  let intent = classify(core)
  if (/\b(?:came|role|job|was) next\b/i.test(core)) intent = 'later'
  if (/\bwhat (?:did|do) they do\b/i.test(core) && !/(?:about|action|before|after)/i.test(core))
    intent = 'detail'
  const termsLeft = terms(core).filter((t) => !topics.has(t) && !df.has(t))
  const direct = (lead: string, items: Passage[]) =>
    items.length ? cited(copy, question, lead, items.slice(0, 5)) : missing()
  const at = (i: number) => docs.filter((d) => d.chapter === i)
  const position = (i: number) => at(i).filter((d) => d.label === 'Position')
  const detail = (i: number) => {
    const items = at(i).filter(
      (d) => d.label === 'Role description' || d.label === 'Responsibility',
    )
    return items.length ? items.slice(0, 2) : position(i)
  }
  if (!order.length) return missing()
  if (/\b(?:location|based|located)\b/i.test(question) && !companies.length)
    return direct(
      'Here’s the location the candidate shared.',
      docs.filter((d) => d.label === 'Location'),
    )
  if (termsLeft.length) {
    const known = new Set(docs.flatMap((d) => terms(d.text)))
    if (termsLeft.some((t) => !known.has(t))) return missing()
  }
  const topic = skillMap(copy).find((t) =>
    (' ' + words(question).join(' ') + ' ').includes(' ' + words(t.name).join(' ') + ' '),
  )
  const follow = followOnly.test(question)
  const eligible = companies.length ? companies : follow && last.length === 1 ? last : order
  if (topic && !/\b(?:impact|results?|outcomes?)\b/i.test(question)) {
    const support = topic.roles
      .filter((i) => eligible.includes(i))
      .slice(0, 3)
      .flatMap((i) => {
        const tagged = at(i).find(
          (p) => p.kind === 'skill' && p.text.toLowerCase() === topic.name.toLowerCase(),
        )
        const example =
          tagged && at(i).find((p) => p.story === tagged.story && p.label === 'What I did')
        return example ?? detail(i)[0]
      })
    if (support.length)
      return direct(
        'I found ' +
          (support.length === 1 ? 'one related role' : support.length + ' related roles') +
          ' for ' +
          topic.name +
          '. Here’s the candidate’s wording.',
        support,
      )
    if (companies.length || follow) return missing()
    return direct(
      'The candidate lists this skill without a related example in the shared roles.',
      docs.filter((d) => d.kind === 'skill' && d.text === topic.name),
    )
  }
  if (termsLeft.length) {
    const hits = askCareer(copy, termsLeft.join(' ')).filter((p) =>
      p.chapter === null ? !companies.length : eligible.includes(p.chapter),
    )
    if (!hits.length) return missing()
    if (/\bhow many\b/i.test(question)) {
      const figures = docs.filter(
        (d) =>
          d.label === 'Reported figure' &&
          d.chapter !== null &&
          eligible.includes(d.chapter) &&
          terms(d.text).some((t) => termsLeft.includes(t)),
      )
      if (figures.length)
        return direct('These are the figures listed for the matching work.', figures)
      return missing('I don’t see a figure for that question.')
    }
    if (/\b(?:results?|impact|outcomes?)\b/i.test(question)) {
      const results = docs.filter(
        (d) =>
          d.kind === 'result' && hits.some((h) => h.chapter === d.chapter && h.story === d.story),
      )
      return direct('Here are the figures or outcomes from the matching work.', results)
    }
    return direct('Here’s what I found in the candidate’s own words.', hits)
  }
  if (intent === 'overview' || intent === 'compare') {
    const roles = companies.length
      ? companies
      : /first and last/i.test(question)
        ? [...new Set([order[0], order.at(-1)!])]
        : order
    if (intent === 'compare' && roles.length < 2)
      return missing('I need two shared roles to compare their work.')
    const chronological = order.filter((i) => roles.includes(i)).reverse()
    const sample =
      chronological.length <= 3
        ? chronological
        : [
            chronological[0],
            chronological[Math.floor(chronological.length / 2)],
            chronological.at(-1)!,
          ]
    return direct(
      intent === 'compare'
        ? 'Here’s how the candidate describes the work in each role.'
        : 'Here’s a tour of the shared roles, starting with the earliest.',
      sample.flatMap((i) => (intent === 'compare' ? detail(i).slice(0, 1) : position(i))),
    )
  }
  if (intent === 'first' || intent === 'last') {
    const index = intent === 'first' ? order.at(-1)! : order[0]
    return direct(
      intent === 'first'
        ? 'The earliest entry on this timeline is shown here.'
        : 'Here’s the most recent entry on this timeline.',
      position(index),
    )
  }
  if (intent === 'skill' && !companies.length && !follow) {
    const seen = new Set<string>()
    const skills = docs.filter((p) => {
      if (p.kind !== 'skill' || seen.has(p.text.toLowerCase())) return false
      seen.add(p.text.toLowerCase())
      return true
    })
    return direct(
      'The candidate lists ' +
        skills.length +
        ' distinct ' +
        (skills.length === 1 ? 'skill.' : 'skills.') +
        (skills.length > 5 ? ' Here are the first five.' : ''),
      skills,
    )
  }
  const global = /\b(?:listed|overall|across|all)\b/i.test(question)
  const focus = companies.length ? companies : !global ? last : []
  if (!companies.length && follow && !focus.length && intent !== 'story')
    return missing(
      'Which role do you mean?',
      order.slice(0, 3).map((i) => 'Tell me about ' + copy.chapters[i].company + '.'),
    )
  if (
    focus.length > 1 &&
    (follow ||
      intent === 'action' ||
      intent === 'insight' ||
      intent === 'detail' ||
      intent === 'dates' ||
      companies.length > 1)
  ) {
    return missing(
      'Which role should I use?',
      focus
        .slice(0, 3)
        .map(
          (i) => 'Tell me about ' + copy.chapters[i].role + ' at ' + copy.chapters[i].company + '.',
        ),
    )
  }
  const i = focus.length === 1 ? focus[0] : undefined
  if (intent === 'earlier' || intent === 'later') {
    if (i === undefined)
      return missing('Choose a role first so I can follow its place on the timeline.')
    const next = order[order.indexOf(i) + (intent === 'earlier' ? 1 : -1)]
    if (next === undefined)
      return missing('That’s the end of the shared timeline in this direction.')
    return direct(
      intent === 'earlier'
        ? 'The preceding role on the timeline is below.'
        : 'Here’s the next role on the timeline.',
      position(next),
    )
  }
  const context = i === undefined ? docs : at(i)
  const story =
    !companies.length && i !== undefined
      ? prior.find((p) => p.chapter === i && p.story !== undefined)?.story
      : undefined
  if (intent === 'impact') {
    const results = context.filter(
      (p) => p.kind === 'result' && (story === undefined || p.story === story),
    )
    return results.length
      ? direct('Here are the candidate’s reported figures and outcomes.', results)
      : missing('I don’t see a figure or outcome for that work.')
  }
  if (intent === 'story' || intent === 'insight' || intent === 'action') {
    const label =
      intent === 'story' ? 'The situation' : intent === 'action' ? 'What I did' : 'What I noticed'
    const excerpts = context.filter(
      (p) => p.label === label && (story === undefined || p.story === story),
    )
    if (excerpts.length) return direct('Here’s how the candidate describes it.', [excerpts[0]])
    if (intent === 'action' && i !== undefined)
      return direct(
        'I can show you the role description, but no specific action is documented in a story.',
        detail(i),
      )
    return missing('I don’t see a shared story covering that question.')
  }
  if (i !== undefined) {
    if (intent === 'dates' && !(copy.chapters[i].startDate || copy.chapters[i].endDate))
      return missing('No dates are listed for this role.')
    if (intent === 'dates' || /\bwhat was their role\b/i.test(question))
      return direct('Here’s the entry as it appears on the timeline.', position(i))
    if (intent === 'skill')
      return direct(
        'These are the skill tags for this role.',
        at(i).filter((p) => p.kind === 'skill'),
      )
    if (companies.length || intent === 'detail' || follow)
      return direct(
        'In the ' +
          copy.chapters[i].role +
          ' role at ' +
          copy.chapters[i].company +
          ', the candidate shared this description.',
        detail(i),
      )
  }
  return direct('Here’s what I found in the candidate’s own words.', askCareer(copy, question))
}
