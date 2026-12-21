'use client'
import { useEffect, useState } from 'react'
import { ArrowUpRight, BookOpen, FileCheck2, Wallet } from 'lucide-react'
import type { AccessView } from '@/domain/access'
import type { Case } from '@/domain/studio'
import type { Contribution } from '@/domain/contributions'
import { exampleContribution } from '@/domain/contribution-demo'
import { Ask, currency, date } from '../shared'
import type { Submit } from './desk'

type Row = Extract<AccessView, { kind: 'admin' }>['rows'][number]
type Release = NonNullable<Row['release']>
const fields = [
  ['title', 'Case title'],
  ['model', 'Process or equipment'],
  ['symptom', 'First observation'],
  ['clue', 'Decisive clue'],
  ['cause', 'Confirmed cause'],
  ['evidence', 'Redacted evidence reference'],
  ['limits', 'Limits and exceptions'],
] as const

function Summary({ data }: { data: Contribution }) {
  return (
    <dl className="case-shared">
      {fields.map(([k, label]) => (
        <div key={k}>
          <dt>{label}</dt>
          <dd>{data[k]}</dd>
        </div>
      ))}
    </dl>
  )
}
export function RecordCard({ record, desk }: { record: Release; desk?: string }) {
  const c = record.current
  useEffect(() => {
    if (location.hash === '#source-' + c.id)
      document.getElementById('source-' + c.id)?.scrollIntoView?.()
  }, [c.id])
  const retired = c.status === 'Withdrawn'
  const stage = retired
    ? 'Retired'
    : c.status === 'In review'
      ? record.requested
        ? 'With reviewer'
        : 'Awaiting assignment'
      : record.license
        ? 'License issued'
        : c.status
  return (
    <section className="gate-inset stack" id={'source-' + c.id}>
      <div className="line">
        <b>
          <FileCheck2 size={18} /> Revision {c.version}
        </b>
        <span className="gate-tag">{stage}</span>
      </div>
      <h3>{c.title}</h3>
      {c.note && <p>Reviewer feedback · {c.note}</p>}
      {record.license && (
        <small>
          {record.license.used} of {record.license.limit} uses · Term ends{' '}
          {date(record.license.until)} UTC
        </small>
      )}
      {!retired && (
        <details>
          <summary>Shared case details</summary>
          <Summary data={c} />
        </details>
      )}
      {record.history.map((row) => (
        <small key={row.version}>
          Revision {row.version} · {row.status}
          {row.note && ' · ' + row.note}
        </small>
      ))}
      {desk && !retired && c.status !== 'Returned' && (
        <a className="link" href={desk + '&case=' + c.id}>
          Review and licensing <ArrowUpRight size={16} />
        </a>
      )}
    </section>
  )
}
export function Payouts({ record }: { record: Release }) {
  const total = record.awards.reduce((sum, x) => sum + x.cents, 0)
  return (
    <section className="panel pad stack gate-payouts">
      <h3>
        <Wallet className="gold" size={21} /> Royalty statement
      </h3>
      <div>
        <strong>{currency(total)}</strong>
        <small>
          {record.awards.length} confirmed {record.awards.length === 1 ? 'use' : 'uses'} · Test
          credits
        </small>
      </div>
      {record.awards.map((x, i) => (
        <div className="line gate-stat" key={i}>
          <div>
            Revision {x.version} · {currency(x.cents)}
            <small>{date(x.earned)} UTC</small>
          </div>
          <span className="gate-tag">{x.status}</span>
        </div>
      ))}
      <small>
        Each confirmed, funded comparison earns one $25 test credit. Totals include held and
        previously distributed credits. No money is owed or paid.
      </small>
    </section>
  )
}
function chooseFields(c: Contribution): Contribution {
  return {
    title: c.title,
    model: c.model,
    symptom: c.symptom,
    clue: c.clue,
    cause: c.cause,
    evidence: c.evidence,
    limits: c.limits,
  }
}
export function VaultForm({ row, demo, submit }: { row: Row; demo: boolean; submit: Submit }) {
  const last = row.release?.current
  const [draft, set] = useState<Contribution>(() =>
    last
      ? chooseFields(last)
      : demo
        ? exampleContribution
        : {
            title: row.pitch!.title,
            model: '',
            symptom: '',
            cause: '',
            clue: '',
            evidence: '',
            limits: '',
          },
  )
  const [cases, show] = useState<Contribution[]>()
  const [warning, warn] = useState('')
  const [reading, wait] = useState(false)
  const [review, preview] = useState(false)
  async function browse() {
    wait(true)
    warn('')
    try {
      const r = await fetch('/api/studio?mode=personal')
      if (!r.ok) throw Error()
      const data = (await r.json()) as { data: { cases: Case[] } }
      show(data.data.cases.filter((c) => c.status !== 'Withdrawn').map(chooseFields))
    } catch {
      warn('Could not load your private vault. You can still enter a redacted case here.')
    } finally {
      wait(false)
    }
  }
  const oversized = fields.some(
    ([k]) => draft[k].length > (k === 'title' ? 110 : k === 'model' ? 75 : 650),
  )
  return (
    <section className="panel pad stack">
      <h2>
        {review ? 'Review before sharing' : last ? 'Revise your contribution' : 'Contribute a case'}
      </h2>
      <small>
        Share a redacted copy with this organization only. Keep names, direct contact details,
        private records and document links out of the case.
      </small>
      {review ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit({ type: 'contribute', data: draft, consent: true, confirm: true })
          }}
        >
          <Summary data={draft} />
          <label className="check">
            <input type="checkbox" required />I have permission to share these fields with the owner
            and independent reviewer. Once approved and licensed, a matched reader may see the clue
            and limits.
          </label>
          <small>
            This copy is separate from your private vault. Retire it here to end access. A confirmed
            use can earn a test royalty assigned to your contributor profile.
          </small>
          <div className="actions">
            <button type="submit" className="btn">
              Submit case for review
            </button>
            <button type="button" className="link" onClick={() => preview(false)}>
              Back to editing
            </button>
          </div>
        </form>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!oversized) preview(true)
          }}
        >
          {!demo && !last && (
            <>
              {!cases ? (
                <button className="link" type="button" disabled={reading} onClick={browse}>
                  <BookOpen size={17} /> {reading ? 'Loading…' : 'Choose from my private vault'}
                </button>
              ) : cases.length ? (
                <label>
                  Private case to copy
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) set(cases[Number(e.target.value)])
                    }}
                  >
                    <option value="">Choose to replace the fields below</option>
                    {cases.map((c, i) => (
                      <option key={i} value={i}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <small>No cases available. Enter a new example below.</small>
              )}
              {warning && <small role="alert">{warning}</small>}
            </>
          )}
          {fields.map(([k, label]) => {
            const basic = k === 'title' || k === 'model',
              max = k === 'title' ? 110 : k === 'model' ? 75 : 650
            const props = {
              required: true,
              value: draft[k],
              minLength: basic ? (k === 'title' ? 3 : 2) : 8,
              maxLength: max,
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                set({ ...draft, [k]: e.target.value }),
            }
            return (
              <label key={k}>
                {label}
                {basic ? <input {...props} /> : <textarea {...props} rows={3} />}
                {draft[k].length > max && (
                  <small className="danger">Shorten this field to {max} characters.</small>
                )}
              </label>
            )
          })}
          <button className="btn" disabled={oversized}>
            Preview shared fields
          </button>
          <small>Edits stay on this page until you submit. Leaving discards them.</small>
        </form>
      )}
    </section>
  )
}

export function Retire({ record, submit }: { record: Release; submit: Submit }) {
  if (record.current.status === 'Withdrawn') return null
  return (
    <div className="stack">
      <small>
        Retiring removes the shared case text and ends future access. Prior use and credit records
        stay visible. This cannot be undone.
      </small>
      <Ask
        label="Retire contribution"
        button="Confirm retirement"
        run={() => submit({ type: 'retire', confirm: true })}
      />
    </div>
  )
}
