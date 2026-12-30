'use client'
import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpDown,
  MapPin,
  ChevronDown,
  ArrowUp,
  Search,
  MessagesSquare,
  BookOpen,
} from 'lucide-react'
import type { Interest } from '@/domain/activity'
import type { EmployerCopy } from '@/domain/stories'
import { askCareer, chronology, period, skillMap, type Passage } from '@/domain/career-guide'
import { StoryExcerpt } from '../career'
import Concierge, { type Verify } from './concierge'

const rolesLabel = (n: number) => n + (n === 1 ? ' role' : ' roles')
function jump(id: string) {
  const node = document.getElementById(id)
  node?.focus({ preventScroll: true })
  node?.scrollIntoView?.({ block: 'center' })
}
function Guide({ copy, visit }: { copy: EmployerCopy; visit: (p: Passage) => void }) {
  const [draft, write] = useState(''),
    [question, ask] = useState('')
  const answers = useMemo(() => askCareer(copy, question), [copy, question])
  const prompts = []
  if (copy.chapters.some((r) => r.metrics.length || r.stories.length))
    prompts.push('What results are listed?')
  if (
    copy.profile.skills.length ||
    copy.chapters.some((r) => r.stories.some((s) => s.skills.length))
  )
    prompts.push('Which skills are listed?')
  const role = copy.chapters.at(-1)
  if (role) prompts.push('What was their role at ' + role.company + '?')
  function submit(q: string) {
    write(q)
    ask(q.trim())
  }
  return (
    <section className="cg-guide" aria-label="Career guide">
      <MessagesSquare className="gold" size={25} />
      <h2>Ask about this career</h2>
      <p>Search the candidate’s own words. Questions stay in this tab.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(draft)
        }}
      >
        <input
          aria-label="Career question"
          placeholder="Ask about a skill or result…"
          maxLength={240}
          value={draft}
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={!draft.trim()} aria-label="Ask question">
          <ArrowUp size={21} />
        </button>
      </form>
      <div aria-live="polite">
        {question && (
          <div className="cg-answer">
            <b>{question}</b>
            {!answers.length ? (
              <p>
                No clear match in this profile. Try a role, company or skill the candidate listed.
              </p>
            ) : (
              <>
                <small>From the profile</small>
                {answers.map((p, i) => (
                  <div className="cg-quote" key={i}>
                    <small>{p.label}</small>
                    <blockquote>{p.text}</blockquote>
                    <button className="link" onClick={() => visit(p)}>
                      View {p.chapter === null ? 'profile' : copy.chapters[p.chapter].role}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                ))}
              </>
            )}
            <button className="link" onClick={() => submit('')}>
              Clear question
            </button>
          </div>
        )}
      </div>
      <div className="cg-prompts">
        {prompts.map((q) => (
          <button onClick={() => submit(q)} key={q}>
            {q}
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
    </section>
  )
}
export default function Explore({
  copy,
  concierge,
  verify,
  onInterest,
}: {
  copy: EmployerCopy
  concierge?: boolean
  verify?: Verify
  onInterest?: (item: Interest) => void
}) {
  const [filter, pick] = useState(''),
    [oldest, reverse] = useState(false)
  const topics = useMemo(() => skillMap(copy), [copy])
  const selected = topics.find((t) => t.name === filter)
  const timeline = chronology(copy)
  const [open, expand] = useState<number[]>(timeline.length ? [timeline[0].i] : [])
  const roles = (oldest ? timeline.reverse() : timeline).filter(
    ({ i }) => !selected || selected.roles.includes(i),
  )
  function visit(p: Passage) {
    pick('')
    const i = p.chapter
    if (i !== null) {
      expand((prev) => (prev.includes(i) ? prev : [...prev, i]))
      onInterest?.({ kind: 'role', index: i })
    }
    window.setTimeout(
      () =>
        jump(
          i === null
            ? p.kind === 'skill'
              ? 'cg-skills'
              : 'cg-intro'
            : 'cg-job-' + i + (p.story === undefined ? '' : '-story-' + p.story),
        ),
      0,
    )
  }
  const profile = copy.profile
  const stories = copy.chapters.reduce((n, j) => n + j.stories.length, 0)
  return (
    <>
      <div id="cg-intro" tabIndex={-1} className="cg-hero">
        <div className="cg-width">
          <div className="cg-eyebrow">Career profile</div>
          <h1>{profile.name || 'Your Webume'}</h1>
          {profile.title && <div className="cg-title">{profile.title}</div>}
          {profile.location && (
            <p className="cg-place">
              <MapPin size={16} />
              {profile.location}
            </p>
          )}
          {profile.summary && <p className="cg-summary">{profile.summary}</p>}
          <div className="cg-overview">
            <span>{rolesLabel(timeline.length)}</span>
            {!!topics.length && (
              <span>
                {topics.length} {topics.length === 1 ? 'skill' : 'skills'}
              </span>
            )}
            {!!stories && (
              <span>
                {stories} {stories === 1 ? 'story' : 'stories'}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className={'cg-width cg-grid' + (concierge === false ? ' cg-no-guide' : '')}>
        <div className="cg-main">
          {!!topics.length && (
            <section id="cg-skills" tabIndex={-1} className="cg-topics">
              <h2>Skills across roles</h2>
              <p>
                {topics.some((t) => t.roles.length)
                  ? 'Choose a skill to find related work. A number shows how many roles mention it or use similar language.'
                  : 'Skills listed by the candidate. No related roles found in the shared descriptions.'}
              </p>
              <div className="cg-tags">
                {topics.some((t) => t.roles.length) && (
                  <button aria-pressed={!selected} onClick={() => pick('')}>
                    All roles
                  </button>
                )}
                {topics.map((t, index) =>
                  t.roles.length ? (
                    <button
                      key={t.name}
                      aria-pressed={selected === t}
                      onClick={() => {
                        if (selected !== t) onInterest?.({ kind: 'skill', index })
                        pick(selected === t ? '' : t.name)
                      }}
                    >
                      {t.name} <span>{t.roles.length}</span>
                    </button>
                  ) : (
                    <span key={t.name}>{t.name}</span>
                  ),
                )}
              </div>
            </section>
          )}
          <div className="cg-section">
            <h2>Experience</h2>
            {timeline.length > 1 && (
              <button className="link" onClick={() => reverse(!oldest)}>
                <ArrowUpDown size={16} />
                {oldest ? 'Oldest first' : 'Newest first'}
              </button>
            )}
          </div>
          <div aria-live="polite">
            {selected && (
              <p>
                {rolesLabel(roles.length)} related to {selected.name}.{' '}
                <button className="link" onClick={() => pick('')}>
                  Show all roles
                </button>
              </p>
            )}
          </div>
          <ol className="cg-timeline">
            {roles.map(({ role: r, i }) => {
              const active = open.includes(i)
              const details = !!(
                r.stories.length ||
                r.description ||
                r.responsibilities.some(Boolean) ||
                r.metrics.length
              )
              const id = 'cg-job-' + i
              const head = (
                <>
                  <span className="cg-when">{period(r) || 'Dates not listed'}</span>
                  <span className="cg-role">{r.role}</span>
                  <span className="cg-org">{r.company}</span>
                  {!!r.stories.length && (
                    <span className="cg-count">
                      <BookOpen size={15} />{' '}
                      {r.stories.length === 1 ? '1 story' : r.stories.length + ' stories'}
                    </span>
                  )}
                </>
              )
              return (
                <li key={i} id={id} tabIndex={-1}>
                  <h3>
                    {details ? (
                      <button
                        className="cg-toggle"
                        aria-expanded={active}
                        aria-controls={id + '-details'}
                        onClick={() => {
                          if (!active) onInterest?.({ kind: 'role', index: i })
                          expand(active ? open.filter((n) => n !== i) : [...open, i])
                        }}
                      >
                        {head}
                        <ChevronDown size={20} />
                      </button>
                    ) : (
                      <span className="cg-toggle">{head}</span>
                    )}
                  </h3>
                  {selected && (
                    <small>
                      {selected.tagged.includes(i) ? 'Tagged by the candidate' : 'Related wording'}{' '}
                      · {selected.name}
                    </small>
                  )}
                  {details && (
                    <div hidden={!active} id={id + '-details'}>
                      {r.description && <p>{r.description}</p>}
                      {!!r.responsibilities.length && (
                        <ul>
                          {r.responsibilities.filter(Boolean).map((v, k) => (
                            <li key={k}>{v}</li>
                          ))}
                        </ul>
                      )}
                      {!!r.metrics.length && (
                        <div className="cg-figures">
                          {r.metrics.map((m, k) => (
                            <span key={k}>
                              <strong>{m.value}</strong> {m.label}
                            </span>
                          ))}
                        </div>
                      )}
                      {r.stories.map((s, j) => (
                        <div key={j} tabIndex={-1} id={id + '-story-' + j}>
                          <StoryExcerpt value={s} />
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
        {concierge !== false && (
          <aside>
            {concierge ? (
              <Concierge copy={copy} visit={visit} verify={verify} />
            ) : (
              <Guide copy={copy} visit={visit} />
            )}
            <div className="cg-note">
              <Search size={16} />{' '}
              <span>
                Answers quote this profile only. Roles, skills and results are supplied by the
                candidate.
              </span>
            </div>
          </aside>
        )}
      </div>
    </>
  )
}
