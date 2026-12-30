'use client'
import { useState } from 'react'
import { FileUp, Plus, Printer, PenLine, Download, BriefcaseBusiness, Feather } from 'lucide-react'
import { readProfile, profileExport, type Chapter, type Profile } from '@/domain/studio'
import { type EmployerCopy, storySteps, storyUrl, type Narrative } from '@/domain/stories'
import { JobView, Blank, Ask, download, Field, type Tools } from './shared'
const unique = (text: string) =>
  Array.from(
    new Set(
      text
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  )
export function StoryExcerpt({ value, preview = false }: { value: Narrative; preview?: boolean }) {
  return (
    <article className="story-excerpt">
      <h4>{value.headline || 'Your story title'}</h4>
      {storySteps.map(([key, label]) => (
        <div key={key} className="story-passage">
          <strong>{label}</strong>
          <p>{value[key] || (preview ? <i>Waiting for your words</i> : null)}</p>
        </div>
      ))}
      {!!value.skills.length && (
        <div className="actions">
          {value.skills.map((v) => (
            <span className="chip" key={v}>
              {v}
            </span>
          ))}
        </div>
      )}
    </article>
  )
}
export function Portfolio({ db, example }: { db: EmployerCopy; example: boolean }) {
  const p = db.profile
  return (
    <div className="portfolio">
      {example && <small>SAMPLE PORTFOLIO · FICTIONAL EXPERIENCE</small>}
      <h2>{p.name || 'Your Webume'}</h2>
      <h3>{p.title}</h3>
      <small>{p.location}</small>
      <p>{p.summary}</p>
      <div className="actions">
        {p.skills.map((s, i) => (
          <span key={i} className="chip">
            {s}
          </span>
        ))}
      </div>
      {db.chapters.map((j, index) => (
        <section key={index}>
          <JobView j={j} />
          {j.stories.map((story, i) => (
            <StoryExcerpt key={i} value={story} />
          ))}
        </section>
      ))}
    </div>
  )
}
export function Career({ tools: u }: { tools: Tools }) {
  const { db, open } = u,
    p = db.profile
  return (
    <>
      <div className="bar">
        <h1>My Webume</h1>
        <div className="actions">
          <a className="link story-entry" href={'/employer?mode=' + u.mode}>
            <BriefcaseBusiness size={18} />
            Employer profile
          </a>
          <a className="link story-entry" href={storyUrl(u.mode)}>
            <Feather size={18} />
            Career stories
          </a>
          <button className="btn ghost" onClick={() => open({ kind: 'import' })}>
            <FileUp />
            Import profile
          </button>
          <button className="btn" onClick={() => open({ kind: 'print' })}>
            <Printer />
            Employer view
          </button>
        </div>
      </div>
      <div className="split">
        <div className="stack">
          <div className="bar">
            <h2>Career chapters</h2>
            <button className="link" onClick={() => open({ kind: 'addJob' })}>
              <Plus />
              Add chapter
            </button>
          </div>
          {!db.chapters.length && (
            <Blank>Add a role to start capturing what you learned there.</Blank>
          )}
          {db.chapters.map((j) => (
            <article key={j.id} className="panel pad job">
              <JobView j={j} />
              {(db.stories || [])
                .filter((s) => s.chapter === j.id)
                .map((s) => (
                  <a key={s.id} className="story-mini" href={storyUrl(u.mode, s.id)}>
                    <Feather size={16} />
                    <span>{s.content.headline}</span>
                    <small>{s.included ? 'In employer view' : 'Private'}</small>
                  </a>
                ))}
              <div className="actions">
                <button className="link" onClick={() => open({ kind: 'interview', chapter: j.id })}>
                  Capture a case
                </button>
                <button className="link subtle" onClick={() => open({ kind: 'addJob', id: j.id })}>
                  Edit chapter
                </button>
                <small>
                  {db.cases.filter((c) => c.chapter === j.id && c.status !== 'Withdrawn').length}{' '}
                  active cases
                </small>
              </div>
            </article>
          ))}
        </div>
        <aside className="panel pad">
          <div className="bar">
            <BriefcaseBusiness className="gold" />
            <button className="link" onClick={() => open({ kind: 'profile' })}>
              <PenLine />
              Edit profile
            </button>
          </div>
          <h2>{p.name || 'Your name'}</h2>
          <h4>{p.title || 'Add a headline'}</h4>
          <small>{p.location}</small>
          <p>{p.summary || 'Tell the story behind your experience.'}</p>
          <div className="actions">
            {p.skills.map((s, i) => (
              <span key={i} className="chip">
                {s}
              </span>
            ))}
          </div>
          <hr />
          <button
            className="link"
            disabled={!p.name}
            onClick={() => download(profileExport(db), 'Webume-profile.json')}
          >
            <Download />
            Export Webume JSON
          </button>
          <p className="hint">
            {!p.name && 'Add your display name to enable JSON export. '}Only the stories you choose
            appear in employer view. The JSON export contains your profile and roles only.
          </p>
        </aside>
      </div>
    </>
  )
}
export function EditProfile({ u }: { u: Tools }) {
  const [p, set] = useState<Profile>(u.db.profile),
    [skills, list] = useState(p.skills.join(', '))
  const field = (k: Exclude<keyof Profile, 'skills'>, label: string, n: number) => (
    <Field
      label={label}
      value={p[k]}
      on={(v) => set({ ...p, [k]: v })}
      large={k === 'summary'}
      max={n}
      required={k === 'name'}
    />
  )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        u.save({ type: 'profile', data: { ...p, skills: unique(skills) } }, 'Profile saved')
      }}
    >
      {field('name', 'Display name', 90)}
      {field('title', 'Professional headline', 130)}
      {field('location', 'Location', 120)}
      {field('summary', 'Professional story', 2200)}
      <Field label="Skills, separated by commas" on={list} value={skills} max={5758} />
      <button className="btn">Save profile</button>
    </form>
  )
}
export function EditJob({ u, id }: { u: Tools; id?: string }) {
  const [j, set] = useState<Chapter>(
    u.db.chapters.find((j) => j.id === id) ?? {
      id: '',
      company: '',
      role: '',
      startDate: '',
      endDate: '',
      description: '',
      metrics: [],
      responsibilities: [],
    },
  )
  const incomplete = j.metrics.some((m) => Boolean(m.value.trim()) !== Boolean(m.label.trim()))
  const f = (
    k: 'role' | 'company' | 'startDate' | 'endDate' | 'description',
    label: string,
    max: number,
  ) => (
    <Field
      required={k === 'role' || k === 'company'}
      label={label}
      on={(v) => set({ ...j, [k]: v })}
      value={j[k]}
      large={k === 'description'}
      max={max}
    />
  )
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (incomplete) return
          u.save(
            {
              type: 'chapter',
              id,
              data: {
                ...j,
                responsibilities: j.responsibilities.filter((s) => s.trim()),
                metrics: j.metrics.filter((m) => m.value.trim() && m.label.trim()),
              },
            },
            'Career chapter saved',
          )
        }}
      >
        {f('role', 'Role', 130)}
        {f('company', 'Company', 140)}
        <div className="two">
          {f('startDate', 'Started', 40)}
          {f('endDate', 'Ended or present', 40)}
        </div>
        {f('description', 'What did you do?', 3500)}
        <Field
          large
          label="Responsibilities, one per line"
          max={12019}
          value={j.responsibilities.join('\n')}
          on={(v) => set({ ...j, responsibilities: v.split('\n') })}
        />
        {j.metrics.map((m, i) => (
          <div className="two" key={i}>
            {(['value', 'label'] as const).map((k) => (
              <Field
                key={k}
                label={k === 'value' ? 'Result' : 'Measurement'}
                max={k === 'value' ? 80 : 160}
                value={m[k]}
                on={(v) =>
                  set({ ...j, metrics: j.metrics.map((a, b) => (i === b ? { ...a, [k]: v } : a)) })
                }
              />
            ))}
          </div>
        ))}
        {j.metrics.length < 15 && (
          <button
            type="button"
            className="link"
            onClick={() => set({ ...j, metrics: [...j.metrics, { value: '', label: '' }] })}
          >
            + Add a measurable result
          </button>
        )}
        {incomplete && (
          <p role="alert" className="hint">
            Enter both Result and Measurement or clear both fields.
          </p>
        )}
        <button className="btn" disabled={incomplete}>
          Save chapter
        </button>
      </form>
      {id && (
        <Ask
          label="Remove chapter"
          run={() => u.save({ type: 'removeChapter', id }, 'Chapter removed')}
        />
      )}
    </>
  )
}
export function Importer({ u }: { u: Tools }) {
  const [profile, set] = useState<ReturnType<typeof readProfile>>(),
    [selected, pick] = useState<number[]>([]),
    [error, warn] = useState('')
  async function parse(file?: File) {
    set(undefined)
    warn('')
    if (!file) return
    if (file.size > 1500000) return warn('Choose a file under 1.5 MB.')
    try {
      const value = readProfile(JSON.parse(await file.text()))
      set(value)
      pick(value.chapters.map((_, i) => i))
    } catch {
      warn(
        'Choose a Webume ProfileData JSON file with basics.name and an experience array and up to 40 roles.',
      )
    }
  }
  return (
    <div className="stack">
      <p>
        Choose an assembled Webume profile in JSON format. Name, headline, location, story and
        skills will replace these fields. New roles are added. Existing roles and cases stay intact.
      </p>
      <button
        className="link"
        onClick={() =>
          download(
            profileExport({
              ...u.db,
              profile: { ...u.db.profile, name: u.db.profile.name || 'Your name' },
            }),
            'Webume-format.json',
          )
        }
      >
        Download current profile as a template
      </button>
      <label>
        Webume JSON
        <input type="file" accept=".json" onChange={(e) => parse(e.target.files?.[0])} />
      </label>
      {error && <p role="alert">{error}</p>}
      {profile && (
        <>
          <h3>{profile.data.name}</h3>
          <p>
            {profile.data.title} · {profile.data.location}
          </p>
          <p>{profile.data.summary}</p>
          <small>{profile.data.skills.join(', ')}</small>
          {profile.chapters.map((j, i) => (
            <label className="check" key={i}>
              <input
                type="checkbox"
                checked={selected.includes(i)}
                onChange={(e) =>
                  pick(e.target.checked ? [...selected, i] : selected.filter((k) => k !== i))
                }
              />
              {j.role} · {j.company} {j.startDate}
            </label>
          ))}
          <button
            className="btn"
            onClick={() =>
              u.save(
                {
                  type: 'import',
                  data: profile.data,
                  chapters: profile.chapters.filter((_, i) => selected.includes(i)),
                },
                'Profile imported',
              )
            }
          >
            Import selected profile
          </button>
        </>
      )}
    </div>
  )
}

// Serialize only the read-only React portfolio subtree, which contains escaped text.
export function exportPage() {
  const portfolio = document.querySelector('dialog .portfolio')
  if (!portfolio) return
  const source =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;"><title>Webume | Career portfolio</title><style>body{background:#0a1323;color:#fff8ef;font:17px/1.6 system-ui;max-width:820px;padding:5vw;margin:auto;overflow-wrap:anywhere}h2,h3{font:normal clamp(34px,5vw,65px)/1.1 Georgia,serif;margin:12px 0}h3{color:#efd09b;font-size:1.6rem}section{border-top:1px solid #364258;padding:28px 0;margin-top:25px}small,p{color:#c6cfdc;white-space:pre-line}.chip{background:#1c2e45;padding:5px 12px;border-radius:9px;display:inline-block;margin:0 8px 8px 0}strong{color:#f6d393}.story-excerpt{margin:26px 0;border-left:2px solid #caa572;padding:2px 0 3px 22px}.story-excerpt h4{font:normal 1.6rem Georgia;margin:4px 0 14px}.story-passage strong{font-size:.84rem;text-transform:uppercase;letter-spacing:.11em}.story-passage p{margin:2px 0 14px}.story-excerpt .actions{display:flex;flex-wrap:wrap;gap:6px}.story-excerpt .chip{margin:0}footer{letter-spacing:.2em;font-size:14px}@media print{*{background:white!important;color:#1a2c39!important}section{break-inside:avoid}}</style></head><body><main>' +
    portfolio.outerHTML +
    '</main><footer>WEBUME</footer></body></html>'
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([source], { type: 'text/html' }))
  a.download = 'Webume-career.html'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
