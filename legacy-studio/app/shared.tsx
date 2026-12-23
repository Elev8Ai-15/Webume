'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X, Layers3, Package, ScanLine, Boxes, Users, BookOpen, Store } from 'lucide-react'
import type { Case, Chapter, Command, Mode, Studio, Ticket } from '@/domain/studio'
export type Popup = {
  kind:
    | 'profile'
    | 'addJob'
    | 'import'
    | 'interview'
    | 'detail'
    | 'match'
    | 'result'
    | 'settings'
    | 'activity'
    | 'guide'
    | 'invite'
    | 'print'
  id?: string
  chapter?: string
}
export type Save = (
  cmd: Command,
  msg: string,
  keep?: boolean,
) => Promise<{ data: Studio; token?: string } | undefined>
export type Tools = {
  db: Studio
  mode: Mode
  save: Save
  open: (v: Popup | null) => void
  active: boolean
  ai: boolean
}
export const dollars = (c: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: c % 100 ? 2 : 0,
  }).format((c || 0) / 100)
export const currency = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n / 100)
export const date = (at: number) =>
  new Date(at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
export function download(data: unknown, name: string, csv = false) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([csv ? String(data) : JSON.stringify(data, null, 2)], {
      type: csv ? 'text/csv' : 'application/json',
    }),
  )
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
export function csv(rows: (string | number)[][], name: string) {
  download(
    rows
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              (/^[=+@\-\s]/.test(String(v)) ? "'" : '') +
              String(v).replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n'),
    name + '.csv',
    true,
  )
}
export const total = (db: Studio, id?: string) =>
  db.credits.filter((e) => !id || e.source === id).reduce((s, v) => s + v.cents, 0)
export function Icon({ item }: { item: Case }) {
  const icons = [Package, Boxes, Users, ScanLine, Store, Layers3, BookOpen]
  const i = /^c[0-5]$/.test(item.id) ? Number(item.id[1]) : item.title.length % 7
  const I = icons[i]
  return (
    <span className={'tile hue' + i}>
      <I size={22} />
    </span>
  )
}
export function Badge({ value }: { value: string }) {
  return <span className={'badge ' + value.toLowerCase().replaceAll(' ', '')}>{value}</span>
}
export function Blank({ children }: { children: ReactNode }) {
  return <div className="blank">{children}</div>
}
export function Modal({
  title,
  children,
  close,
  error,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  error: string
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const n = ref.current!
    if (!n.open) n.showModal()
    return () => n.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className={wide ? 'wide' : ''}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="iconbtn" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <div className="modal-body">{children}</div>
    </dialog>
  )
}
export function Ask({
  label,
  run,
  button = 'Confirm',
}: {
  label: string
  run: () => void
  button?: string
}) {
  const [confirm, set] = useState(false)
  if (confirm)
    return (
      <div className="ask">
        Are you sure?{' '}
        <button className="link danger" onClick={run}>
          {button}
        </button>
        <button className="link" onClick={() => set(false)}>
          Cancel
        </button>
      </div>
    )
  return (
    <button className="link danger" onClick={() => set(true)}>
      {label}
    </button>
  )
}
export function Field({
  label,
  value,
  on,
  help,
  required = false,
  large = false,
  max = 120,
  placeholder = '',
}: {
  label: string
  value: string
  on: (s: string) => void
  help?: string
  required?: boolean
  large?: boolean
  max?: number
  placeholder?: string
}) {
  const props = {
    required,
    maxLength: max,
    placeholder,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => on(e.target.value),
  }
  return (
    <label>
      {label}
      {!!help && <small>{help}</small>}
      {large ? <textarea rows={4} {...props} /> : <input {...props} />}
    </label>
  )
}
export function Facts({ item: c }: { item: Case }) {
  return (
    <>
      <div className="line">
        <Badge value={c.status} />
        <small>
          Revision {c.version} · {date(c.at)}
        </small>
      </div>
      <h3>{c.title}</h3>
      <p>
        {c.model} · {c.origin}
      </p>
      <dl>
        {[
          ['Observation', c.symptom],
          ['Decisive clue', c.clue],
          ['Confirmed cause', c.cause],
          ['Evidence reference', c.evidence],
          ['Limits', c.limits],
          ['Review note', c.note],
        ].map(
          ([k, v]) =>
            !!v && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
    </>
  )
}
export function Outcome({ t, c }: { t: Ticket; c?: Case }) {
  return (
    <>
      <small>
        {t.buyer} · {t.ticket} · {date(t.at)}
      </small>
      <h3>{t.model}</h3>
      <p>{t.query}</p>
      <dl>
        <div>
          <dt>Usual answer · {t.minutes} min</dt>
          <dd>{t.baseline}</dd>
        </div>
        <div>
          <dt>{c ? 'Locked match' : 'Declined'}</dt>
          <dd>{t.reason}</dd>
        </div>
      </dl>
      {c && (
        <section className="inset">
          <Facts item={c} />
        </section>
      )}
      {t.score && (
        <div className="notice">
          <b>
            {t.score.accept ? 'Matched the recorded cause' : 'No credit'} · {t.score.minutes} min
          </b>
          <p>{t.score.note}</p>Usual answer {t.score.usual ? 'correct' : 'incorrect'}.
        </div>
      )}
    </>
  )
}
export function Decision({
  id,
  t,
  send,
  disabled = false,
  blocked = false,
}: {
  id: string
  t?: Ticket
  send: (cmd: Command) => void
  disabled?: boolean
  blocked?: boolean
}) {
  const [note, setNote] = useState(''),
    [usual, setUsual] = useState(false),
    [minutes, setMinutes] = useState(''),
    [accept, setAccept] = useState('')
  const ok = accept === 'yes'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send(
          t
            ? { type: 'score', id, note, accept: ok, usual, minutes: Number(minutes) }
            : { type: 'review', id, note, accept: ok },
        )
      }}
    >
      <Field
        label={t ? 'What did the original record establish?' : 'Review rationale'}
        help={
          t
            ? 'Reveal the result only after locking both answers.'
            : 'Check the evidence, permission and scope before approval.'
        }
        large
        max={750}
        required
        on={setNote}
        value={note}
      />
      {t && (
        <>
          <label>
            Assisted review time in minutes
            <input
              type="number"
              min="0"
              max="10000"
              step="0.1"
              required
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={usual} onChange={(e) => setUsual(e.target.checked)} />
            The usual answer was correct
          </label>
        </>
      )}
      <label>
        Decision
        <select required value={accept} onChange={(e) => setAccept(e.target.value)}>
          <option value="">Choose a decision</option>
          {!blocked && (
            <option value="yes">
              {t ? 'Correct and material to the result' : 'Approve this case'}
            </option>
          )}
          <option value="no">{t ? 'No credit' : 'Return for changes'}</option>
        </select>
      </label>
      {note.trim().length < 8 && <small>Enter at least eight characters for your rationale.</small>}
      <button className="btn" disabled={disabled || note.trim().length < 8}>
        {t ? 'Record outcome' : 'Submit decision'}
      </button>
    </form>
  )
}
export function JobView({ j }: { j: Omit<Chapter, 'id'> }) {
  return (
    <>
      <small>{[j.startDate, j.endDate].filter(Boolean).join(' – ')}</small>
      <h3>{j.role}</h3>
      <strong>{j.company}</strong>
      <p>{j.description}</p>
      {j.responsibilities.length > 0 && (
        <ul>
          {j.responsibilities.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      )}
      <div className="actions">
        {j.metrics.map((m, i) => (
          <span className="chip" key={i}>
            <strong>{m.value}</strong> {m.label}
          </span>
        ))}
      </div>
    </>
  )
}
