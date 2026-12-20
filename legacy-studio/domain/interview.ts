import type { Input } from './studio'
export type Notes = Omit<Input, 'consent' | 'chapter'>
export type Key = keyof Notes
export const fields: [Key, string, number][] = [
  ['title', 'Story title', 110],
  ['model', 'Process or equipment', 75],
  ['symptom', 'First observation', 1200],
  ['clue', 'Decisive clue', 1200],
  ['cause', 'Confirmed cause', 1200],
  ['evidence', 'Evidence reference', 1000],
  ['limits', 'Limits and exceptions', 1000],
]
export type Turn = { id: string; who: 'Ellis' | 'You'; text: string; final: boolean; key?: Key }
export const questions: [Key, string][] = [
  [
    'symptom',
    'Think of a time your experience helped you spot something others missed. What was happening?',
  ],
  ['clue', 'What did you notice that a newer colleague might have missed?'],
  ['model', 'What would you call that process, or the equipment involved?'],
  ['cause', 'Looking back, what did you confirm was behind it?'],
  ['evidence', 'How did you verify that, without naming anyone or sharing private details?'],
  ['limits', 'When would you be careful about applying that lesson again?'],
  ['title', 'If that story were a chapter in a book, what would you call it?'],
]
export function question(index: number, turns: Turn[]) {
  const answer = turns.filter((x) => x.who === 'You').at(-1)?.text || ''
  if (index === 1) {
    if (/shift|overnight|weekend|morning|tuesday|daily/i.test(answer))
      return 'You mentioned the timing. What changed from one shift or day to the next?'
    if (/inventory|shelf|stock|store|sales/i.test(answer))
      return 'What did you see on the floor that the numbers alone couldn’t tell you?'
    if (/team|staff|hiring|manager|colleague/i.test(answer))
      return 'What was the first thing you noticed about how the team was working?'
  }
  if (index === 4 && /not sure|unknown|guess|suspect|maybe/i.test(answer))
    return 'Let’s leave the cause open. Which part of the story can you verify?'
  return questions[index]?.[1] || ''
}
export function mergeTurn(turns: Turn[], next: Turn[]): Turn[] {
  const copy = turns.slice()
  for (const t of next) {
    const i = copy.findIndex((x) => x.id === t.id && x.who === t.who)
    if (i < 0) {
      const last = copy.at(-1)
      if (last?.who === t.who && last.text === t.text && last.final && last.key === t.key) continue
      copy.push(t)
    } else if (!copy[i].final || t.final) copy[i] = t
  }
  return copy
}
function topic(q: string): Key | undefined {
  if (/\btitle\b|call (?:the |this )?story|chapter in a book|what would you call it\b/i.test(q))
    return 'title'
  if (/exception|wouldn.t|would you (?:avoid|be careful)|limits?|would this .{0,8}fail/i.test(q))
    return 'limits'
  if (/evidence|how did you (?:confirm|know|verify|check)|can you verify|record|proof/i.test(q))
    return 'evidence'
  if (/process|equipment|model number/i.test(q)) return 'model'
  if (/cause|behind it|turned out|responsible for/i.test(q)) return 'cause'
  if (/what was happening|happened|notice first|situation|first sign/i.test(q)) return 'symptom'
  if (
    /missed|clue|different|stood out|tipped you|what did you notice|what changed|numbers alone|team was working/i.test(
      q,
    )
  )
    return 'clue'
}
export function stopRequest(text: string) {
  const phrase = text
    .trim()
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[,.!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return /^(?:(?:can|could|would) (?:we|you)|i(?:'d| would) like to|i want to|let's)?\s*(?:please )?(?:(?:end|stop|finish)(?: (?:the |this |our )?(?:call|interview|conversation|recording))?|hang up|goodbye)(?: (?:now|here))?(?: please| thank you| thanks)?$/.test(
    phrase,
  )
}

export function suggest(turns: Turn[]): Notes {
  const out: Notes = {
    title: '',
    model: '',
    symptom: '',
    clue: '',
    cause: '',
    evidence: '',
    limits: '',
  }
  let current: Key | undefined = 'symptom'
  let previous: Key | undefined
  let continued: Key | undefined
  const tooLong = new Set<Key>()
  for (const t of turns) {
    if (!t.final) continue
    if (t.who === 'Ellis') {
      current = topic(t.text)
      continued = undefined
      continue
    }
    if (stopRequest(t.text) || /^(?:skip|repeat|say that again)[.?!]*$/i.test(t.text.trim()))
      continue
    const correction =
      !!previous &&
      /^(?:actually[, ]+)?(?:I meant\b|correction\b|let me correct that\b|I misspoke\b)/i.test(
        t.text,
      )
    // Subsequent caption fragments belong to the corrected answer until Ellis speaks again.
    const k: Key | undefined = correction ? previous : t.key || continued || current
    const append = !!continued && !t.key && !correction
    continued = undefined
    if (k && correction) tooLong.delete(k)
    if (k && !tooLong.has(k) && (correction || !out[k] || append)) {
      // Explicit corrections replace the prior suggestion. Oversize replies stay in the transcript.
      const value = append ? [out[k], t.text].join(' ').trim() : t.text
      if (value.length > fields.find((f) => f[0] === k)![2]) tooLong.add(k)
      out[k] = tooLong.has(k) ? '' : value
      continued = k
    }
    if (k) previous = k
  }
  return out
}
export const displayTime = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
