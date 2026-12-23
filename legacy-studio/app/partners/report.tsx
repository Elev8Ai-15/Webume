'use client'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, Printer, FileCheck2, BookOpenCheck } from 'lucide-react'
import type { PilotReport, Summary } from '@/domain/pilot'
import { Ask, date, Modal } from '../shared'
import { Form, type Props } from './forms'
import { readDesk, type Options } from './client'

type ReportProps = Props & { options: Options }

function minutes(value: number) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value) + ' min'
}

function Sheet({ s, at, demo }: { s: Summary; at?: number; demo: boolean }) {
  const d = s.difference
  return (
    <article className="pilot-sheet">
      <div className="pilot-brand">
        <strong>Webume</strong>
        <span>
          {demo ? 'Fictional sample' : 'Private'} · {at ? date(at) + ' UTC' : 'Preview'}
        </span>
      </div>
      <h2>Closed incident review</h2>
      <p>
        One reader’s historical comparisons{at ? ' at the time of sharing' : ' to date'}.{' '}
        {demo && 'All results are simulated.'}
      </p>
      <div className="pilot-stats">
        <div>
          <strong>{s.total}</strong>Submitted
        </div>
        <div>
          <strong>{s.graded}</strong>Reviewed
        </div>
        <div>
          <strong>{s.unmatched}</strong>No match
        </div>
        <div>
          <strong>{s.ungraded}</strong>Ungraded
        </div>
      </div>
      <section>
        <h3>What reviewers confirmed</h3>
        {s.graded ? (
          <>
            <div className="pilot-pair">
              <span>Usual answer correct</span>
              <b>
                {s.usual} of {s.graded}
              </b>
            </div>
            <div className="pilot-pair">
              <span>Assisted answer correct and clue made a difference</span>
              <b>
                {s.confirmed} of {s.graded}
              </b>
            </div>
            <p>
              {s.graded - s.confirmed} of {s.graded} assisted answers did not meet both conditions.
              The two rows use different criteria. Only reviewed tickets count here.
            </p>
          </>
        ) : (
          <p>
            No answers have been graded. A no-match means Webume did not offer a clue. It says
            nothing about the reader’s answer.
          </p>
        )}
      </section>
      <section>
        <h3>Time comparison</h3>
        {d === null ? (
          <p>
            No comparable pairs yet. Time is shown only when the usual answer was correct and the
            assisted answer met both conditions.
          </p>
        ) : (
          <>
            <div className="pilot-pair">
              <span>Usual median</span>
              <b>{minutes(s.before!)}</b>
            </div>
            <div className="pilot-pair">
              <span>Assisted median</span>
              <b>{minutes(s.after!)}</b>
            </div>
            <p>
              Across {s.paired} {s.paired === 1 ? 'ticket' : 'tickets'} meeting both review
              standards, the median change per ticket was{' '}
              {d === 0 ? 'zero' : minutes(Math.abs(d)) + (d > 0 ? ' faster' : ' slower')} with the
              clue. Times are self-reported.
            </p>
          </>
        )}
      </section>
      <section>
        <h3>Handoff checklist</h3>
        <ul>
          {s.ungraded > 0 && (
            <li>Check which ungraded tickets can still be completed with the assigned reviewer.</li>
          )}
          {s.unmatched > 0 && (
            <li>
              Check the model and opening observations for unmatched tickets. Leave unsupported
              results unresolved.
            </li>
          )}
          {s.graded > s.confirmed && (
            <li>
              Review unconfirmed answers against the closed record. Separate incorrect answers from
              clues that added little.
            </li>
          )}
          {s.confirmed > 0 && (
            <li>
              Check whether the same observation helps on a different closed incident. Keep the
              known answer hidden until review.
            </li>
          )}
          <li>
            Keep private evidence with its owner. Use only redacted, permitted records for
            follow-up.
          </li>
        </ul>
      </section>
      <p className="pilot-caption">
        Historical exercise only. One reader gave both answers in sequence. This cannot establish
        the effect on a live job or predict savings.
      </p>
    </article>
  )
}

// Rebuild only the report's text and layout for the offline file. Exclude all
// controls, URLs, IDs and data attributes from the live page.
function saveSheet(article: HTMLElement, demo: boolean) {
  const clean = (node: Node): Node => {
    if (node.nodeType === 3) return document.createTextNode(node.textContent ?? '')
    if (
      !(node instanceof HTMLElement) ||
      !/^(ARTICLE|DIV|STRONG|SPAN|H2|H3|P|SECTION|B|UL|LI)$/.test(node.tagName)
    )
      return document.createTextNode('')
    const part = document.createElement(node.tagName)
    if (/^pilot-[a-z]+$/.test(node.className)) part.className = node.className
    for (const child of node.childNodes) part.appendChild(clean(child))
    return part
  }
  const body = (clean(article) as HTMLElement).outerHTML
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'"><title>Webume · Pilot report</title>
    <style>
    body{font:16px/1.5 system-ui,sans-serif;color:#142942;margin:0;background:#edf1f4}article{max-width:710px;margin:3vw auto;padding:5%;background:white;border-top:5px solid #ae7934}h2,h3,strong{font-family:Georgia,serif;font-weight:400}h2{font-size:2rem;margin-bottom:0}h3{font-size:1.38rem;margin-bottom:8px}p{margin:8px 0;color:#3d5063}.pilot-brand,.pilot-pair,.pilot-stats{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}.pilot-brand{color:#80521c}strong{display:block;font-size:1.8rem}.pilot-stats{border-block:1px solid #bbcad1;margin:20px 0;padding:12px 0}.pilot-pair{padding:6px 0;border-bottom:1px solid #d5dfe8}.pilot-caption{font-size:.9rem;border-top:1px solid #ae7934;padding-top:12px}section{break-inside:avoid}li{margin:.35em 0}@media print{article{margin:0;padding:0}body{background:white;font-size:11pt}}
    </style></head><body>${body}</body></html>`
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  link.download = demo ? 'Webume-sample-report.html' : 'Webume-pilot-report.html'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}

function Shared({
  report,
  options,
  close,
  save,
  view,
  demo,
}: ReportProps & { report: PilotReport; close: () => void }) {
  const [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [visible, show] = useState(false)
  const id = useRef(0),
    article = useRef<HTMLDivElement>(null)
  const reader = view.role === 'reader'
  async function verify(action?: 'print' | 'file') {
    const n = ++id.current
    wait(true)
    warn('')
    try {
      const { res, data } = await readDesk(options)
      if (n !== id.current) return
      const v = data.view
      const approved = v?.recipients?.find((x) => !x.expired && x.report?.id === report.id)?.report
      const current = reader ? v?.report : approved
      if (
        !res.ok ||
        !v ||
        v.paused ||
        v.id !== view.id ||
        view.role !== v.role ||
        !current ||
        current.id !== report.id ||
        JSON.stringify(current) !== JSON.stringify(report)
      )
        throw Error()
      show(true)
      if (action === 'print') window.print()
      if (action === 'file') {
        const sheet = article.current?.querySelector<HTMLElement>('.pilot-sheet')
        if (sheet) saveSheet(sheet, demo)
      }
    } catch {
      if (n === id.current) {
        show(false)
        warn('Could not verify this report. Close it and refresh the organization to check access.')
      }
    } finally {
      if (n === id.current) wait(false)
    }
  }
  const open = useEffectEvent(() => void verify())
  const invalidate = useEffectEvent(() => {
    id.current++
  })
  useEffect(() => {
    let disposed = false
    queueMicrotask(() => {
      if (!disposed) open()
    })
    const visibility = () => {
      if (document.visibilityState === 'hidden') {
        id.current++
        show(false)
      } else open()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      disposed = true
      invalidate()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  // Print styles hide the surrounding workspace and keep only a top-level dialog.
  return createPortal(
    <Modal title="Private pilot report" wide error={error} close={close}>
      <div className="stack" aria-busy={busy}>
        {busy && (
          <small className="noPrint" role="status">
            Checking report access…
          </small>
        )}
        {visible && (
          <>
            <div className="actions noPrint">
              <button className="btn" disabled={busy} onClick={() => verify('print')}>
                <Printer />
                Print or save PDF
              </button>
              <button className="btn ghost" disabled={busy} onClick={() => verify('file')}>
                <Download />
                Save offline report
              </button>
            </div>
            <div ref={article}>
              <Sheet s={report.summary} demo={demo} at={report.at} />
            </div>
            <small className="noPrint">
              Saved files remain available after online access ends. Keep copies private.
            </small>
            {reader && !report.receipt && (
              <form
                className="noPrint"
                onSubmit={(e) => {
                  e.preventDefault()
                  const followUp = new window.FormData(e.currentTarget).has('followUp')
                  close()
                  save({ type: 'receiveReport', id: report.id, followUp })
                }}
              >
                <label className="check">
                  <input type="checkbox" name="followUp" />
                  I’d like to discuss another review.
                </label>
                <small>
                  Your response appears in the owner’s workspace. This places no order and sends no
                  email.
                </small>
                <button disabled={busy} className="btn">
                  Acknowledge report
                </button>
              </form>
            )}
            {report.receipt && (
              <p className="noPrint">
                Acknowledged {date(report.receipt.at)}
                {report.receipt.followUp ? ' · Follow-up requested' : ''}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>,
    document.body,
  )
}

function Access(props: ReportProps & { report: PilotReport }) {
  const [opened, open] = useState(false)
  const { report: r, view, save } = props
  return (
    <div className="stack">
      <div className="line">
        <div>
          <b className="gold">Pilot report available</b>
          <small className="pilot-term">
            Shared {date(r.at)} · Expires {new Date(r.expires).toUTCString()}
          </small>
        </div>
        <button className="btn" onClick={() => open(true)}>
          <FileCheck2 />
          Open pilot report
        </button>
      </div>
      {r.receipt ? (
        <p>
          Acknowledged {date(r.receipt.at)}
          {r.receipt.followUp && ' · Follow-up requested'}
        </p>
      ) : (
        view.role === 'owner' && <small>Waiting for the reader to acknowledge.</small>
      )}
      {view.role === 'owner' && (
        <Ask
          label="Withdraw report"
          button="Confirm withdrawal"
          run={() => save({ type: 'withdrawReport', id: r.id })}
        />
      )}
      {opened && <Shared {...props} close={() => open(false)} />}
    </div>
  )
}
export function ReaderReport(props: ReportProps) {
  return props.view.report ? (
    <section className="panel pad">
      <Access {...props} report={props.view.report} />
    </section>
  ) : null
}

export function Reports(props: ReportProps & { selected: string; choose?: (id: string) => void }) {
  const { view, save, demo, selected, choose } = props
  const people = view.recipients ?? []
  const recipient =
    people.find((x) => x.id === selected) ?? people.find((x) => x.preview.total) ?? people[0]
  if (!recipient)
    return (
      <section className="panel pad stack">
        <h2>Private pilot reports</h2>
        <p>Invite a reader in Members. After they join, their results will be available here.</p>
      </section>
    )
  const { report, preview: s, expired } = recipient
  const active = report && !expired
  return (
    <div className="pilot-layout">
      <section className="panel pad stack" key={recipient.id}>
        <h2>
          <BookOpenCheck />
          Pilot reports
        </h2>
        {choose ? (
          <label>
            Report recipient
            <select value={recipient.id} onChange={(e) => choose(e.target.value)}>
              {people.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.email} · {x.preview.total} submitted
                  {x.report?.receipt?.followUp ? ' · Follow-up requested' : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div>
            <small>Report recipient</small>
            <b>{recipient.email}</b>
          </div>
        )}
        <p>
          Each reader gets only their own totals. Reports omit names, tickets, answers, private
          evidence, reviewer notes and billing.
        </p>
        {!active && s.total > 0 && !s.graded && !s.unmatched && (
          <p className="notice">Finish a review before sharing. All matches are still ungraded.</p>
        )}
        {active ? (
          <>
            {JSON.stringify(s) !== JSON.stringify(report.summary) && (
              <p className="notice">
                New results are available. The shared copy is unchanged. Withdraw it before sharing
                an update.
              </p>
            )}
            {view.paused ? (
              <Ask
                label="Withdraw report"
                button="Confirm withdrawal"
                run={() => save({ type: 'withdrawReport', id: report.id })}
              />
            ) : (
              <>
                <Access {...props} report={report} />
                {report.receipt?.followUp && (
                  <a
                    className="link"
                    href={
                      '/retention?mode=' +
                      (demo ? 'sample' : 'personal') +
                      '&org=' +
                      encodeURIComponent(view.id)
                    }
                  >
                    Review follow-up request
                  </a>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {expired && (
              <p>
                The previous report expired.{' '}
                {report?.receipt?.followUp && 'This reader requested a follow-up.'}
              </p>
            )}
            {s.graded + s.unmatched > 0 && !view.paused && (
              <Form
                label="Share pilot report"
                confirm="I checked the preview and authorize this reader to see and save it."
                submit={() => save({ type: 'shareReport', reader: recipient.id, confirm: true })}
              />
            )}
          </>
        )}
        <small>
          Access lasts 30 days in this workspace. No email is sent. Withdrawal cannot recall files
          already saved.
        </small>
      </section>
      {s.total ? (
        <Sheet s={s} demo={demo} />
      ) : (
        <section className="panel pad stack">
          <h2>Start with a closed incident</h2>
          <p>Run a comparison as a reader. A graded answer or a no-match result unlocks sharing.</p>
          {demo && (
            <a className="link" href="/revenue?mode=sample">
              Open Revenue to run a sample pilot
            </a>
          )}
        </section>
      )}
    </div>
  )
}
