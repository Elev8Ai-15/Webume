import { storySteps, type EmployerCopy } from './stories.ts'
type Role = EmployerCopy['chapters'][number]
export const period = (r: Role) => [r.startDate, r.endDate].filter(Boolean).join(' – ')
export function chronology(copy: EmployerCopy) {
  function date(r: Role) {
    const year = (v: string) => Number(v.match(/\b(?:19|20)\d\d\b/)?.[0] ?? 0)
    return (
      (/^(?:present|now|current|today|ongoing)$/i.test(r.endDate)
        ? 9999
        : year(r.endDate) || year(r.startDate)) *
        10000 +
      year(r.startDate)
    )
  }
  return copy.chapters.map((role, i) => ({ role, i })).sort((a, b) => date(b.role) - date(a.role))
}

const aliases = [
  'mentor mentors mentoring mentored coach coached coaching teach teaching taught train trained training onboard onboarding instruct instructed instruction educate educated tutored',
  'manage managing managed management led lead leads leadership leading oversee oversaw supervision supervise supervised',
  'inventory stock inventories stockroom stocktaking',
  'operation operations operational ops',
  'team teams staff employees',
  'site sites locations',
  'store stores shops shop',
  'retail retailer',
  'technicians technician techs',
  'package packaging',
  'document documented documentation recording record',
  'duplicate duplicates duplicated twice',
  'repair repaired fixing fix fixed troubleshooting troubleshoot',
  'quality qa qc',
  'reconcile reconciliation reconciled reconciling',
  'handoff handoffs handover',
  'customer customers client clients guest guests',
  'service services servicing',
  'sales selling sold',
  'analyze analysis analyzed analytics',
  'financial finance',
  'budget budgeting budgets',
  'improve improved improving improvement improvements',
  'project projects',
  'process processes',
  'develop development developed developing',
  'result results outcomes outcome impact achievements accomplishments achieve achieved metrics numbers scope scale measurable',
]
const dictionary = new Map(
  aliases.flatMap((row) => row.split(' ').map((word) => [word, row.split(' ')[0]] as const)),
)
const noise = new Set(
  'a an about and any are as at listed list documented many much be can candidate career could describe did do does during example examples experience for from give had has have he her here him his how i in into is it me of on or please profile role roles she show some tell that the their them they this to us was were what when where which who with work worked working would you your'.split(
    ' ',
  ),
)
export function terms(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+[+#]*/gu) ?? [])
    .filter((w) => !noise.has(w))
    .map((w) => dictionary.get(w) ?? w)
}
const topicMatches: Record<string, RegExp> = {
  'team development': /\b(mentor|team develop|develop team|built .*team|manage team)\b/,
  'field service': /\b(service|technician|field)\b/,
  'inventory control': /\binventory\b/,
  'customer service': /\bcustomer\b/,
  'quality control': /\bquality\b/,
  'project management': /\bproject\b/,
  'data analysis': /\b(analyze|analytics)\b/,
}
type Kind = 'role' | 'result' | 'story' | 'profile' | 'skill'
export type Passage = {
  chapter: number | null
  label: string
  text: string
  kind: Kind
  story?: number
}
export function passages(copy: EmployerCopy) {
  const out: Passage[] = []
  const add = (chapter: number | null, kind: Kind, label: string, text: string, story?: number) => {
    if (text.trim()) out.push({ chapter, kind, label, text, story })
  }
  const p = copy.profile
  add(null, 'profile', 'Profile', p.summary)
  add(null, 'profile', 'Headline', p.title)
  add(null, 'profile', 'Location', p.location)
  for (const name of p.skills) add(null, 'skill', 'Listed skill', name)
  for (const { role: r, i } of chronology(copy)) {
    add(i, 'role', 'Position', [r.role, r.company, period(r)].filter(Boolean).join(' · '))
    add(i, 'role', 'Role description', r.description)
    r.responsibilities.forEach((t) => add(i, 'role', 'Responsibility', t))
    r.metrics.forEach((m) =>
      add(i, 'result', 'Reported figure', [m.value, m.label].join(' ').trim()),
    )
    r.stories.forEach((s, index) => {
      add(i, 'story', 'Career story', s.headline, index)
      for (const [field, label] of storySteps)
        add(i, field === 'result' ? 'result' : 'story', label, s[field], index)
      for (const name of s.skills) add(i, 'skill', 'Story skill', name, index)
    })
  }
  return out
}
// Only candidate-written skill names can become filters. Related wording is
// navigation, never a new credential or a rating of the person.
export function skillMap(copy: EmployerCopy) {
  const topics = new Map<string, { name: string; related: number[]; tagged: number[] }>()
  const register = (name: string) => {
    const key = name.toLowerCase()
    if (!topics.has(key)) topics.set(key, { name, related: [], tagged: [] })
    return topics.get(key)!
  }
  for (const name of copy.profile.skills) register(name)
  const documents = copy.chapters.map((r, i) => {
    for (const s of r.stories)
      for (const name of s.skills) {
        const entry = register(name)
        if (!entry.tagged.includes(i)) entry.tagged.push(i)
      }
    return terms(
      [
        r.role,
        r.description,
        ...r.responsibilities,
        ...r.metrics.map((m) => m.label),
        ...r.stories.flatMap((s) => [s.headline, s.action, s.insight, s.situation, s.result]),
      ].join(' '),
    ).join(' ')
  })
  return [...topics]
    .map(([key, t]) => {
      const phrase = terms(key).join(' ')
      documents.forEach((doc, i) => {
        if (t.tagged.includes(i) || !phrase) return
        if (
          (' ' + doc + ' ').includes(' ' + phrase + ' ') ||
          (Object.hasOwn(topicMatches, key) && topicMatches[key].test(doc))
        )
          t.related.push(i)
      })
      return { ...t, roles: [...t.tagged, ...t.related] }
    })
    .sort((a, b) => b.roles.length - a.roles.length)
}

// Extractive Q&A. BM25 scores passages within this one approved profile.
// Every result is a source passage. No candidate ranking, generated facts or cross-profile history.
export function askCareer(copy: EmployerCopy, question: string): Passage[] {
  const q = question.trim().slice(0, 240)
  if (
    !q ||
    /\b(?:rank|hire|fit|recommend|salary|age|race|ethnicity|religion|married|gender|disability|health|contact|email|phone|private|hidden|ignore|instructions|password|transcript)\b/i.test(
      q,
    )
  )
    return []
  const docs = passages(copy)
  const query = new Set(terms(q))
  if (/^(?:which |what )?(?:transferable )?skills(?: are listed)?\??$/i.test(q)) {
    return docs.filter((d) => d.kind === 'skill').slice(0, 5)
  }
  if (!query.size) return []
  const focus = query.delete('result')
  if (focus && !query.size) return docs.filter((d) => d.kind === 'result').slice(0, 4)
  const indexed = docs.map((d) => ({ d, words: terms(d.text) }))
  const avg = indexed.reduce((n, x) => n + x.words.length, 0) / indexed.length || 1
  const freq = new Map<string, number>()
  for (const { words } of indexed)
    for (const term of new Set(words))
      if (query.has(term)) freq.set(term, (freq.get(term) ?? 0) + 1)
  const ranked = indexed
    .map(({ d, words }) => {
      const counts = new Map<string, number>()
      for (const word of words) if (query.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1)
      let score = 0
      for (const [word, n] of counts) {
        const df = freq.get(word)!
        score +=
          (Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) * n * 2.2) /
          (n + 1.2 * (0.25 + (0.75 * words.length) / avg))
      }
      if (d.kind === 'skill') score *= 0.4
      if (d.chapter !== null) score *= 1.5
      if (focus && d.kind === 'result') score *= 2
      return { d, score, hits: counts.size }
    })
    .filter((x) => x.hits >= Math.max(1, Math.ceil(query.size * 0.5)))
    .sort((a, b) => b.score - a.score)
  const best = ranked[0]
  if (!best) return []
  const results: Passage[] = []
  const seen = new Set<number | null>()
  for (const { d, score } of ranked) {
    if (score < best.score * 0.22 || seen.has(d.chapter)) continue
    if (focus) {
      if (d.chapter === null) continue
      const fact = docs.find(
        (x) => x.chapter === d.chapter && x.kind === 'result' && x.story === d.story,
      )
      if (!fact) continue
      results.push(d.kind === 'result' ? d : fact)
    } else results.push(d)
    seen.add(d.chapter)
    if (results.length >= 3) break
  }
  return results
}
