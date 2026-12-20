'use client'
import { useState } from 'react'
import { Plus, Search, PenLine, Feather } from 'lucide-react'
import { storyUrl } from '@/domain/stories'
import { reviewGaps, type Case, type Input, type Studio, type Ticket } from '@/domain/studio'
import {
  Icon,
  Facts,
  Badge,
  Blank,
  Field,
  Ask,
  total,
  currency,
  Decision,
  type Tools,
} from './shared'
export function Vault({ u, short = false }: { u: Tools; short?: boolean }) {
  const [filter, change] = useState('All'),
    [search, query] = useState('')
  const items = u.db.cases.filter(
    (c) =>
      (filter === 'All' ? c.status !== 'Withdrawn' : filter === c.status) &&
      [c.title, c.origin, c.model, c.symptom, c.clue]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  )
  return (
    <>
      {!short && (
        <>
          <div className="bar">
            <h1>Knowledge vault</h1>
            <div className="actions">
              <a href={storyUrl(u.mode)} className="link story-entry">
                <Feather size={18} />
                Career stories
              </a>
              <button className="btn" onClick={() => u.open({ kind: 'interview' })}>
                <Plus />
                Capture a case
              </button>
            </div>
          </div>
          <div className="filters">
            <div className="search">
              <Search />
              <input
                aria-label="Search cases"
                type="search"
                placeholder="Search cases, models or clues"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by status"
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              {['All', 'Draft', 'In review', 'Approved', 'Returned', 'Withdrawn'].map((a) => (
                <option key={a} value={a}>
                  {a === 'All' ? 'All active cases' : a}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {items.length ? (
        <div className="rows">
          {(short ? items.slice(0, 4) : items).map((c) => (
            <button
              className="caseRow"
              key={c.id}
              onClick={() => u.open({ kind: 'detail', id: c.id })}
            >
              <Icon item={c} />
              <span className="grow">
                <b>{c.title}</b>
                <small>
                  {c.origin.split(' · ')[0]} <i>·</i> {c.model || 'Unspecified'}
                </small>
              </span>
              <Badge value={c.status} />
              {!short && <span className="sum">{currency(total(u.db, c.id))}</span>}
            </button>
          ))}
        </div>
      ) : (
        <Blank>
          {filter !== 'All' || search
            ? 'No cases match your search.'
            : 'Start with one experience you remember well.'}
        </Blank>
      )}
    </>
  )
}
export async function post(args: object) {
  const res = await fetch('/api/studio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'studio' },
    body: JSON.stringify(args),
  })
  const out = (await res.json()) as {
    message?: string
    data: Studio
    version: number
    token?: string
    entry?: Case
    ticket?: Ticket
    target: string
    question: string
  }
  if (!res.ok) throw new Error(out.message || 'Could not save this change.')
  return out
}
const parts = ['Context', 'Observation', 'Evidence', 'Permission']
export function Interview({ u, id, chapter }: { u: Tools; id?: string; chapter?: string }) {
  const old = u.db.cases.find((c) => c.id === id)
  const [item, set] = useState<Input>(
    old
      ? { ...old, consent: false }
      : {
          title: '',
          chapter: chapter || u.db.chapters[0]?.id || '',
          model: '',
          symptom: '',
          clue: '',
          cause: '',
          evidence: '',
          limits: '',
          consent: false,
        },
  )
  const [step, go] = useState(0),
    [tip, show] = useState(''),
    [busy, run] = useState(false)
  const f = (k: Exclude<keyof Input, 'consent'>, label: string, help: string, max = 1200) => (
    <Field
      label={label}
      max={max}
      help={help}
      large={max > 150}
      value={item[k]}
      required
      on={(v) => set({ ...item, [k]: v })}
    />
  )
  const can = [
    item.title.trim().length >= 3 && !!item.chapter && !!item.model.trim(),
    [item.symptom, item.clue].every((v) => v.trim().length >= 8),
    [item.cause, item.evidence, item.limits].every((v) => v.trim().length >= 8),
    item.consent,
  ]
  async function coach() {
    run(true)
    try {
      show(
        (await post({ coach: true, consent: true, clue: item.clue, symptom: item.symptom }))
          .question,
      )
    } catch (e) {
      show((e as Error).message)
    } finally {
      run(false)
    }
  }
  if (!u.db.chapters.length)
    return (
      <div className="stack">
        <h3>Where did this happen?</h3>
        <p>
          Begin with a career chapter. Only your role and company will be attached to the private
          case.
        </p>
        <div className="actions">
          <button className="btn" onClick={() => u.open({ kind: 'addJob' })}>
            Add a chapter
          </button>
          <button className="link" onClick={() => u.open({ kind: 'import' })}>
            Import Webume
          </button>
        </div>
      </div>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!can[step]) return
        if (step < 3) go(step + 1)
        else u.save({ type: 'save', id, data: item, submit: true }, 'Case submitted for review')
      }}
    >
      <div>
        <div className="steps">
          {parts.map((v, i) => (
            <span key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        <small>
          Step {step + 1} of 4 · {parts[step]}
        </small>
      </div>
      {old?.note && <div className="notice">Reviewer feedback · {old.note}</div>}
      {!step && (
        <>
          <h3>Which experience stands out?</h3>
          <label>
            Career chapter
            <select
              value={item.chapter}
              onChange={(e) => set({ ...item, chapter: e.target.value })}
            >
              {u.db.chapters.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.role} · {j.company}
                </option>
              ))}
            </select>
          </label>
          {f('title', 'Case title', 'Describe the problem in a few words.', 110)}
          {f(
            'model',
            'Equipment model or process',
            'Use a precise reference such as Atlas 40 or Cycle count.',
            75,
          )}
          <small>
            Use a closed incident. Omit customer names, confidential details and repair
            instructions.
          </small>
        </>
      )}
      {step === 1 && (
        <>
          <h3>What gave it away?</h3>
          {f(
            'symptom',
            'What did you notice first?',
            'Write the symptom as another reader might report it.',
          )}
          {f(
            'clue',
            'What made this situation different?',
            /shift|week|time|day/i.test(item.symptom)
              ? 'What changed between shifts or times?'
              : 'Which pattern ruled out the obvious explanation? Use a detail beyond the initial symptom.',
          )}
          {u.ai && (
            <>
              <button
                type="button"
                className="link"
                disabled={busy || !item.symptom.trim()}
                onClick={coach}
              >
                Send observation and clue to Claude for a follow-up question
              </button>
              {tip && <p className="notice">{tip}</p>}
            </>
          )}
        </>
      )}
      {step === 2 && (
        <>
          <h3>What confirmed the answer?</h3>
          {f('cause', 'Confirmed cause', 'Describe the historical finding, without instructions.')}
          {f(
            'evidence',
            'Evidence reference',
            'Name a permitted record a reviewer could check.',
            1000,
          )}
          {f(
            'limits',
            'When would this explanation be wrong?',
            'Include exceptions and when to refer to a specialist.',
            1000,
          )}
        </>
      )}
      {step === 3 && (
        <>
          <h3>{item.title}</h3>
          <p>
            {item.model} · {u.db.chapters.find((j) => j.id === item.chapter)?.company}
          </p>
          <div className="inset">
            {[item.symptom, item.clue, item.cause, item.evidence, item.limits].map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={item.consent}
              onChange={(e) => set({ ...item, consent: e.target.checked })}
            />
            I have permission to share this redacted version with an assigned reviewer and use it
            for private historical matching.
          </label>
          <small>
            No public posting or financial agreement. Once submitted, this version is locked.
          </small>
        </>
      )}
      {step > 0 && step < 3 && !can[step] && (
        <small>Write at least eight characters in each field.</small>
      )}
      <div className="bar">
        <button
          type="button"
          className="link"
          disabled={item.title.trim().length < 3}
          onClick={() => u.save({ type: 'save', id, data: item, submit: false }, 'Draft saved')}
        >
          Save draft
        </button>
        <div className="actions">
          {step > 0 && (
            <button type="button" className="link subtle" onClick={() => go(step - 1)}>
              Back
            </button>
          )}
          <button className="btn" disabled={!can[step]}>
            {step === 3 ? 'Submit for review' : 'Continue'}
          </button>
        </div>
      </div>
    </form>
  )
}
export function Detail({ u, c }: { u: Tools; c: Case }) {
  return (
    <div className="stack">
      <Facts item={c} />
      {c.consent && ['In review', 'Approved'].includes(c.status) && (
        <a className="link" href={'/partners?mode=' + u.mode + '&case=' + encodeURIComponent(c.id)}>
          Organization review & licensing
        </a>
      )}
      {(c.status !== 'Withdrawn' || (u.db.stories || []).some((s) => s.id === c.id)) && (
        <a className="link story-entry" href={storyUrl(u.mode, c.id)}>
          <Feather size={18} />
          {(u.db.stories || []).some((s) => s.id === c.id)
            ? 'Open career story'
            : 'Create career story'}
        </a>
      )}
      {c.status === 'Draft' && (
        <small>
          {reviewGaps(c).length
            ? 'Still needed for expert review — ' + reviewGaps(c).join(', ') + '.'
            : 'All case fields are complete. Review your permission before submitting.'}
        </small>
      )}
      {(u.db.stories || []).some((s) => s.id === c.id) && c.status !== 'Withdrawn' && (
        <small>
          {c.status === 'Draft'
            ? 'Discarding this case deletes its career story. Updating this case returns the story to private.'
            : 'Withdrawing or revising this case returns its career story to private.'}
        </small>
      )}
      <div className="actions">
        {['Draft', 'Returned'].includes(c.status) && (
          <button className="btn" onClick={() => u.open({ kind: 'interview', id: c.id })}>
            <PenLine />
            {c.status === 'Draft' ? 'Continue interview' : 'Revise case'}
          </button>
        )}
        {c.status === 'Approved' && (
          <button className="btn" onClick={() => u.open({ kind: 'match', id: c.id })}>
            <Search />
            Test a match
          </button>
        )}
        {c.status === 'In review' && u.mode === 'personal' && (
          <button className="btn" onClick={() => u.open({ kind: 'invite', id: c.id })}>
            Assign reviewer
          </button>
        )}
        {c.status === 'Draft' ? (
          <Ask
            label="Discard draft"
            run={() => u.save({ type: 'discard', id: c.id }, 'Draft discarded')}
          />
        ) : (
          c.status !== 'Withdrawn' && (
            <Ask
              label="Withdraw case"
              run={() => u.save({ type: 'withdraw', id: c.id }, 'Case withdrawn')}
            />
          )
        )}
      </div>
      {c.status === 'In review' && u.mode === 'sample' && (
        <>
          <hr />
          <h3>Simulate a peer review</h3>
          <Decision id={c.id} send={(cmd) => u.save(cmd, 'Sample decision recorded')} />
        </>
      )}
      {c.status === 'Approved' && (
        <small>
          Private trial · {currency(total(u.db, c.id))} in test credits · No funds transferred
        </small>
      )}
    </div>
  )
}
