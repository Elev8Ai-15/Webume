'use client'
import { useState } from 'react'
import { CalendarDays, MessageCircle, CheckCircle2, Clock3 } from 'lucide-react'
import type { Customer, RetentionSnapshot, RetentionAction } from '@/domain/retention'
import { reasons, outcomes } from '@/domain/retention'
import { date } from '../shared'

type Item = Customer['tasks'][number]
type Request = Customer['requests'][number]
type Editor =
  | { type: 'add' }
  | { type: 'plan'; request: Request }
  | { type: 'edit' | 'close' | 'reopen'; task: Item }
type Props = { team: Customer; state: RetentionSnapshot; save: (a: RetentionAction) => void }
const dayText = (key: string) => date(Date.parse(key + 'T00:00:00Z'))
const title = {
  add: 'New follow-up',
  plan: 'Plan reader follow-up',
  edit: 'Edit follow-up',
  close: 'Record outcome',
  reopen: 'Reopen follow-up',
}
const submit = {
  add: 'Save follow-up',
  plan: 'Save follow-up',
  edit: 'Save changes',
  close: 'Save outcome',
  reopen: 'Reopen task',
}
function EditorForm({
  team,
  state,
  save,
  editor,
  cancel,
}: Props & { editor: Editor; cancel: () => void }) {
  const { type } = editor
  const task = 'task' in editor ? editor.task : undefined
  const request = editor.type === 'plan' ? editor.request : undefined
  const expires = request?.expires ?? task?.expires
  const lastDay = expires ? new Date(expires - 1).toISOString().slice(0, 10) : state.limit
  const maxDate = lastDay < state.limit ? lastDay : state.limit
  const dateValue = task && task.due >= state.today && task.due <= maxDate ? task.due : state.today
  const eligible = team.eligible && !team.hasReview
  const demo = state.mode === 'sample'
  const canRecordIntent = team.canRecord && task?.current
  const handle = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new window.FormData(e.currentTarget)
    const value = (name: string) => String(data.get(name) ?? '').trim()
    const base = { org: team.id, confirm: true as const }
    const common = { ...base, due: value('due'), note: value('note') }
    switch (editor.type) {
      case 'add':
        return save({ ...common, type: 'add', reason: value('reason') as (typeof reasons)[number] })
      case 'plan':
        return save({ ...common, type: 'plan', report: editor.request.id })
      case 'edit':
        return save({ ...common, type: 'edit', id: editor.task.id })
      case 'reopen':
        return save({ ...base, type: 'reopen', id: editor.task.id, due: common.due })
      case 'close':
        return save({
          ...base,
          type: 'close',
          id: editor.task.id,
          result: value('outcome') as (typeof outcomes)[number],
          summary: value('summary'),
        })
    }
  }
  return (
    <form className="rt-editor" onSubmit={handle}>
      <div className="line">
        <h3>{title[type]}</h3>
        <button type="button" className="link" onClick={cancel}>
          Cancel
        </button>
      </div>
      {request && <p>{request.reader} requested another review.</p>}
      {task && (
        <p>
          {task.reason} · {task.note}
        </p>
      )}
      {type === 'close' ? (
        <>
          <label>
            Outcome
            <select
              name="outcome"
              required
              defaultValue={task?.inactive ? 'Closed without contact' : ''}
            >
              <option value="" disabled>
                Choose an outcome
              </option>
              {outcomes
                .filter((x) =>
                  task?.inactive
                    ? x === 'Closed without contact'
                    : canRecordIntent || x === 'Completed' || x === 'Closed without contact',
                )
                .map((x) => (
                  <option key={x}>{x}</option>
                ))}
            </select>
          </label>
          <label>
            Outcome note
            <textarea
              required
              name="summary"
              minLength={3}
              maxLength={300}
              rows={3}
              placeholder="What was decided? Omit personal or confidential details."
            />
          </label>
          <small>
            Recording interest or a decision to stop leaves billing unchanged. Use Revenue for
            subscription changes.
          </small>
        </>
      ) : (
        <>
          <div className="rt-fields">
            {type === 'add' && (
              <label>
                Purpose
                <select
                  name="reason"
                  defaultValue={
                    eligible && team.action.status === 'Renewal'
                      ? 'Renewal review'
                      : 'Pilot check-in'
                  }
                >
                  {reasons.map((r) => (
                    <option key={r} disabled={r === 'Renewal review' && !eligible}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Follow-up date (UTC)
              <input
                type="date"
                name="due"
                required
                min={state.today}
                max={maxDate}
                defaultValue={dateValue}
              />
            </label>
          </div>
          {expires && (
            <small>
              Report access ends {date(expires)} at {new Date(expires).toISOString().slice(11, 16)}{' '}
              UTC. Complete the review before then.
            </small>
          )}
          {type !== 'reopen' && (
            <label>
              Private note
              <textarea
                required
                name="note"
                minLength={3}
                maxLength={300}
                rows={3}
                placeholder="What should you check? Leave out personal or confidential details."
                defaultValue={
                  task?.note ?? (demo ? 'Review confirmed matches and discuss remaining uses.' : '')
                }
              />
            </label>
          )}
          {type === 'reopen' && (
            <small>This puts the task back in the queue and clears its current outcome.</small>
          )}
        </>
      )}
      <small>Owner only. Webume sends no messages or calendar invitations.</small>
      <button className="btn">{submit[type]}</button>
    </form>
  )
}

export function FollowUps(props: Props) {
  const { team, state } = props
  const [editor, pick] = useState<Editor>()
  const completed = team.tasks.filter((t) => t.closed)
  const active = team.tasks.filter((t) => !t.closed)
  const card = (t: Item) => {
    const due = t.due < state.today ? 'Overdue' : t.due === state.today ? 'Due today' : 'Scheduled'
    return (
      <article className="rt-task stack" key={t.id}>
        <div className="line">
          <b>{t.reason}</b>
          {t.closed ? (
            <span className="rt-badge">
              <CheckCircle2 />
              {t.closed.result}
            </span>
          ) : (
            <span className={due === 'Scheduled' ? 'rt-badge' : 'rt-badge due'}>
              <Clock3 />
              {due} · {dayText(t.due)}
            </span>
          )}
        </div>
        <p>{t.note}</p>
        {t.inactive && (
          <small>
            The linked request is unavailable. Check the report or close without contact.
          </small>
        )}
        {t.reader && (
          <small>
            {t.reader} · Report expires {date(t.expires!)} UTC
          </small>
        )}
        {t.closed && <p>{t.closed.summary}</p>}
        <div className="line">
          <small>
            {t.term ? t.term + ' · ' : ''}
            {t.closed ? 'Closed ' + date(t.closed.at) : 'Updated ' + date(t.updated)} UTC
          </small>
          <div className="actions">
            {t.closed ? (
              !t.inactive && (
                <button className="link" onClick={() => pick({ type: 'reopen', task: t })}>
                  Reopen
                </button>
              )
            ) : (
              <>
                {!t.inactive && (
                  <button className="link" onClick={() => pick({ type: 'edit', task: t })}>
                    Edit date or note
                  </button>
                )}
                <button className="btn ghost" onClick={() => pick({ type: 'close', task: t })}>
                  Record outcome
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    )
  }
  if (editor) return <EditorForm {...props} editor={editor} cancel={() => pick(undefined)} />
  return (
    <section className="stack rt-section">
      <div className="line">
        <h3>Follow-up queue</h3>
        <button className="link" onClick={() => pick({ type: 'add' })}>
          <CalendarDays /> Add follow-up
        </button>
      </div>
      {team.requests.map((r) => (
        <div className="rt-inbox" key={r.id}>
          <MessageCircle />
          <div>
            <b>Another review requested</b>
            <p>
              {r.reader} · {date(r.at)} UTC
            </p>
            <small>
              Requested through a private pilot report. It expires {date(r.expires)} UTC.
            </small>
          </div>
          <button className="btn" onClick={() => pick({ type: 'plan', request: r })}>
            Plan follow-up
          </button>
        </div>
      ))}
      {active.map(card)}
      {!team.open && (
        <p className="rt-quiet">
          {completed.length
            ? 'All follow-ups are closed.'
            : 'No open follow-ups. Add a check-in for this customer when you’re ready.'}
        </p>
      )}
      {completed.length > 0 && (
        <details className="rt-history">
          <summary>Completed follow-ups ({completed.length})</summary>
          {completed.map(card)}
        </details>
      )}
      <small>Dates use UTC. Internal tasks never contact a reader or change a plan.</small>
    </section>
  )
}
