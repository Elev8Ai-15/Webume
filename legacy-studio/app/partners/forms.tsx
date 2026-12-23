'use client'
import { useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  ClipboardCheck,
  Download,
  KeyRound,
  UsersRound,
  ShieldCheck,
} from 'lucide-react'
import { examples } from '../marketplace/examples'
import type { Action } from '@/domain/partners'
import type { Snapshot } from '@/domain/partner-store'
import { Ask, csv, date } from '../shared'
export type View = NonNullable<Snapshot['view']>
export type Save = (a: Action) => void
export type Props = { view: View; save: Save; demo: boolean; guided?: boolean }
type Grab = (key: string) => string
export function Form({
  children,
  submit,
  label,
  confirm,
}: {
  children?: ReactNode
  submit: (f: Grab) => void
  label: string
  confirm?: string
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new window.FormData(e.currentTarget)
        submit((key) => String(data.get(key) ?? '').trim())
      }}
    >
      {children}
      {confirm && (
        <label className="check">
          <input type="checkbox" required />
          {confirm}
        </label>
      )}
      <button className="btn" type="submit">
        {label}
      </button>
    </form>
  )
}
function Entry({
  label,
  name,
  max = 75,
  min = 1,
  init = '',
  hint,
  large = false,
}: {
  label: string
  name: string
  max?: number
  min?: number
  init?: string
  hint?: string
  large?: boolean
}) {
  const opt = {
    name,
    required: true,
    minLength: min,
    maxLength: max,
    defaultValue: init,
    placeholder: hint,
  }
  return (
    <label>
      {label}
      {large ? <textarea rows={3} {...opt} /> : <input {...opt} />}
    </label>
  )
}
function NumberBox({
  label,
  name = 'minutes',
  init,
  min = 0,
  max = 10000,
}: {
  label: string
  name?: string
  init?: number
  min?: number
  max?: number
}) {
  return (
    <label>
      {label}
      <input
        required
        name={name}
        type="number"
        min={min}
        max={max}
        step={name === 'minutes' ? 'any' : 1}
        defaultValue={init}
      />
    </label>
  )
}
function Note({ init }: { init?: string }) {
  return (
    <Entry
      name="note"
      label="Evidence and reasoning"
      min={8}
      max={750}
      large
      init={init}
      hint="Reference a redacted record and explain the decision."
    />
  )
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={
        'p-state ' +
        (['Active', 'Confirmed', 'Joined', 'Ready to license'].includes(value)
          ? 'p-good'
          : ['Awaiting review', 'Invited', 'Answer needed', 'Awaiting grade'].includes(value)
            ? 'p-pending'
            : '')
      }
    >
      {value}
    </span>
  )
}
export function Members({ view, save, demo, guided }: Props) {
  return (
    <div className="p-columns">
      <section className="stack">
        <h2>Team directory</h2>
        {!view.members.length && (
          <p>Start with a reviewer, then add a separate reader to test a past ticket.</p>
        )}
        {view.members.map((m) => (
          <article className="panel pad stack" key={m.id}>
            <div className="line">
              <div>
                <small>{m.role === 'reader' ? 'Reader' : 'Reviewer'}</small>
                <b>{m.email}</b>
              </div>
              <Status value={m.status} />
            </div>
            {m.status === 'Invited' && (
              <small>Join by {date(m.expires)} through the Organizations page.</small>
            )}
            {m.qualification && (
              <p>
                {m.qualification.scope} · {m.qualification.reference}
                <small>
                  {m.valid ? 'Checked through ' : 'Check expired '}
                  {date(m.qualification.until)}
                </small>
              </p>
            )}
            {m.role === 'reviewer' && m.status === 'Joined' && (
              <details open={!m.qualification || !m.valid}>
                <summary>{m.qualification ? 'Renew qualification' : 'Check qualification'}</summary>
                <Form
                  label="Record qualification"
                  confirm="I checked the reference and the reviewer’s relevant experience."
                  submit={(f) =>
                    save({
                      type: 'qualify',
                      id: m.id,
                      scope: f('scope'),
                      reference: f('reference'),
                      confirm: true,
                    })
                  }
                >
                  <label>
                    Exact model or process
                    <input
                      name="scope"
                      list={'p-scopes-' + m.id}
                      defaultValue={
                        m.qualification?.scope ?? (guided ? view.guide?.scope : undefined)
                      }
                      readOnly={!!m.qualification}
                      maxLength={75}
                      required
                    />
                  </label>
                  <datalist id={'p-scopes-' + m.id}>
                    {[...new Set(view.sources.map((c) => c.model))].map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  <Entry
                    name="reference"
                    label="Qualification reference"
                    max={180}
                    min={5}
                    hint="Reference ID only"
                  />
                  <small>
                    Valid for 90 days. This records your own check. Webume does not authenticate
                    credentials.
                  </small>
                </Form>
              </details>
            )}
            {m.status !== 'Removed' && (
              <Ask
                label={m.status === 'Joined' ? 'Remove member' : 'Cancel invitation'}
                button="Confirm removal"
                run={() => save({ type: 'remove', id: m.id })}
              />
            )}
          </article>
        ))}
      </section>
      <aside className="panel pad stack">
        <h2>
          <UsersRound /> Invite a member
        </h2>
        <small>
          {demo
            ? 'Use fictional addresses only. Switch roles to accept a sample invitation.'
            : 'In-app invitations expire in seven days. The recipient needs separate site access and must sign in with the invited email. No email is sent.'}
        </small>
        {view.paused ? (
          <p>Resume the organization to add members.</p>
        ) : (
          <Form
            label="Create invitation"
            submit={(f) =>
              save({
                type: 'invite',
                email: f('email'),
                role: f('role') === 'reader' ? 'reader' : 'reviewer',
              })
            }
          >
            <label>
              Member email
              <input
                required
                type="email"
                name="email"
                maxLength={200}
                placeholder="name@example.org"
              />
            </label>
            <label>
              Access role
              <select name="role">
                <option value="reviewer">Reviewer · check evidence</option>
                <option value="reader">Reader · test past tickets</option>
              </select>
            </label>
          </Form>
        )}
      </aside>
    </div>
  )
}
export function Licenses({
  view,
  save,
  demo,
  preferred,
  members,
  guided,
}: Props & { preferred: string; members: (() => void) | string }) {
  const [source, select] = useState(preferred)
  const current =
    view.sources.find((c) => c.id === source) ??
    view.sources.find((c) => c.experts.length > 0) ??
    view.sources[0]
  const mode = demo ? 'sample' : 'personal'
  return (
    <div className={guided ? 'stack' : view.grants.length ? 'p-columns p-licenses' : 'p-columns'}>
      {(!guided || view.guide?.step === 'issue') && (
        <section className="stack">
          <h2>Reviews & licenses</h2>
          {!view.grants.length && (
            <div className="panel pad stack">
              <BadgeCheck size={30} className="gold" />
              <h3>Choose a case for review</h3>
              <p>
                An expert checks the evidence and limits for one revision. You decide when to let
                readers use the clue.
              </p>
              <small>
                Closed historical tickets only. A match counts as a use. A reviewer must confirm its
                value before a simulated credit appears.
              </small>
            </div>
          )}
          {view.grants.map((g) => (
            <article className="panel pad stack" key={g.id}>
              <div className="line">
                <small>
                  {g.model} · Revision {g.revision}
                </small>
                <Status value={g.status} />
              </div>
              <h3>
                <a
                  href={
                    g.contributed
                      ? '/access?mode=' + mode + '&org=' + view.id + '#source-' + g.source
                      : '/?mode=' + mode + '#case=' + g.source
                  }
                >
                  {g.title}
                </a>
                {g.contributed && <small>Private contribution · Funded comparisons only</small>}
              </h3>
              <small>Reviewer · {g.expert}</small>
              {g.decision && (
                <p>
                  {g.decision.note}
                  <small>
                    {g.decision.accept ? 'Approved' : 'Returned'} · {date(g.decision.at)}
                  </small>
                </p>
              )}
              {g.status === 'Ready to license' && (
                <Form
                  label="Activate license"
                  confirm="The agreement permits this organization to use this revision for closed-ticket comparisons."
                  submit={(f) =>
                    save({
                      type: 'issue',
                      id: g.id,
                      days: Number(f('days')),
                      limit: Number(f('limit')),
                      agreement: f('agreement'),
                      confirm: true,
                    })
                  }
                >
                  <Entry
                    label="Agreement reference"
                    name="agreement"
                    min={3}
                    max={120}
                    init={demo ? 'SAMPLE-019' : ''}
                    hint="Reference only, no contract text"
                  />
                  <div className="two">
                    <NumberBox label="Duration in days" name="days" min={1} max={365} init={30} />
                    <NumberBox label="Use limit" name="limit" min={1} max={120} init={5} />
                  </div>
                </Form>
              )}
              {g.license && (
                <div className="p-terms">
                  <div className="line">
                    <b>{g.license.agreement}</b>
                    <b>
                      {g.license.used} of {g.license.limit} uses
                    </b>
                  </div>
                  <progress
                    value={g.license.used}
                    max={g.license.limit}
                    aria-label="License usage"
                  />
                  <small>Expires {new Date(g.license.until).toUTCString()}</small>
                </div>
              )}
              {g.status === 'Expert unavailable' && (
                <small>
                  Check the reviewer’s membership and qualification. Revoke this assignment before
                  switching experts.
                </small>
              )}
              {!['Revoked', 'Returned', 'Expired', 'Source unavailable'].includes(g.status) && (
                <Ask
                  label={g.license ? 'Revoke license' : 'Revoke review'}
                  button="Confirm revocation"
                  run={() => save({ type: 'revoke', id: g.id })}
                />
              )}
            </article>
          ))}
        </section>
      )}
      {(!guided || view.guide?.step === 'request') && (
        <aside className="panel pad stack">
          <h2>
            <KeyRound /> Request review
          </h2>
          {view.paused ? (
            <p>Resume the organization to request a review.</p>
          ) : current ? (
            <>
              <label>
                Case revision
                <select value={current.id} onChange={(e) => select(e.target.value)}>
                  {view.sources.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} · v{c.revision}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                {current.model} ·{' '}
                <a
                  href={
                    current.contributed
                      ? '/access?mode=' + mode + '&org=' + view.id + '#source-' + current.id
                      : '/?mode=' + mode + '#case=' + current.id
                  }
                >
                  Inspect source
                </a>
              </small>
              {current.experts.length ? (
                <Form
                  key={current.id}
                  label="Request expert review"
                  confirm="I can share this redacted case and its evidence reference with the selected reviewer."
                  submit={(f) =>
                    save({
                      type: 'request',
                      source: current.id,
                      expert: f('expert'),
                      confirm: true,
                    })
                  }
                >
                  <label>
                    Qualified reviewer
                    <select name="expert" required>
                      {current.experts.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.email}
                        </option>
                      ))}
                    </select>
                  </label>
                </Form>
              ) : (
                <>
                  <p>
                    Check a reviewer’s qualifications for <b>{current.model}</b> before sharing.
                  </p>
                  {typeof members === 'string' ? (
                    <a className="btn" href={members}>
                      Manage members
                    </a>
                  ) : (
                    <button className="btn" onClick={members}>
                      Manage members
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <p>
              Submit another case with permission to share it in your{' '}
              <a href={'/?mode=' + mode + '#vault'}>knowledge vault</a>.
            </p>
          )}
        </aside>
      )}
    </div>
  )
}

const scenarios: Record<
  string,
  { review: string; query: string; baseline: string; answer: string; record: string; note: string }
> = {
  c0: {
    review: 'The cross-line comparison supports a batch issue within the stated limits.',
    query: 'Carton seams split on one shift. Creases followed the supplier batch across lines.',
    baseline: 'Possibly a change in the shift routine.',
    answer:
      'A packaging lot issue is more likely because the same creases appear on different lines.',
    record:
      'The closed report traced both failures to one carton lot. Changing the shift routine did not resolve it.',
    note: 'The lot comparison pointed to the stock that both lines used.',
  },
  c1: {
    review: 'The reconciled count supports checking for duplicate transfers at shift change.',
    query:
      'Weekly stock counts drifted at closing. The gap appeared near midnight on transfer nights.',
    baseline: 'An associate probably skipped a shelf during the closing count.',
    answer:
      'Compare both transfer records. A single transfer may have been counted twice during handoff.',
    record:
      'The recount agreed with the shelf tags. One inbound transfer was posted by both shifts. Removing the second posting reconciled the count. No returns were open.',
    note: 'The second answer identified the duplicate posting confirmed in the reconciliation.',
  },
  c5: {
    review: 'The packing slips show which print runs need a bin check.',
    query: 'Wrong inserts in sealed orders clustered around revised print runs.',
    baseline: 'The operator missed the final check.',
    answer: 'Check whether the revised leaflets shared a bin with an earlier version.',
    record: 'Two print versions shared one bin label. Correcting the bin separated the leaflets.',
    note: 'The second answer connected the mixed versions to the shared bin.',
  },
}
function scenario(view: View, demo: boolean, guided?: boolean) {
  return demo && guided ? scenarios[view.guide?.example ?? ''] : undefined
}
export function Reviews({ view, save, demo, guided }: Props) {
  const waiting = view.grants.filter((g) => g.facts)
  return (
    <div className="stack">
      {waiting.map((g) => (
        <article className="panel pad stack" key={g.id}>
          <small>
            {g.model} · Revision {g.revision}
          </small>
          <h2>{g.title}</h2>
          {g.contributed && (
            <small>Feedback is visible to the contributor. Omit names and personal details.</small>
          )}

          <div className="p-columns">
            <dl>
              {Object.entries(g.facts!).map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Form
              label="Record review"
              confirm="I reviewed the evidence independently and have no conflict of interest."
              submit={(f) =>
                save({
                  type: 'decide',
                  id: g.id,
                  accept: f('decision') === 'yes',
                  note: f('note'),
                  confirm: true,
                })
              }
            >
              <label>
                Decision
                <select name="decision" required defaultValue={demo ? 'yes' : ''}>
                  <option value="" disabled>
                    Choose a decision
                  </option>
                  <option value="yes">Approve for this organization</option>
                  <option value="no">Return for changes</option>
                </select>
              </label>
              <Note
                init={
                  guided
                    ? scenario(view, demo, guided)?.review
                    : demo && g.source === 'c0'
                      ? scenarios.c0.review
                      : ''
                }
              />
            </Form>
          </div>
        </article>
      ))}
      {!waiting.length && !view.runs.length && (
        <p className="notice">
          No open assignments. A case needs an owner request and a ticket needs a locked answer.
        </p>
      )}
      {!guided && <Tickets view={view} save={save} demo={demo} />}
    </div>
  )
}
export function NewTicket({ save, demo, view, guided }: Props) {
  const sample = scenario(view, demo, guided)
  return (
    <aside className="panel pad stack">
      <h2>
        <ClipboardCheck /> Test a past ticket
      </h2>
      <small>
        Enter only redacted details. Leave out the known result. The owner and assigned reviewer can
        see your answers.
      </small>
      <Form
        label="Lock baseline and match"
        confirm="This is a closed, permitted ticket. A match consumes one use."
        submit={(f) =>
          save({
            type: 'test',
            ...(guided ? { guided: true as const } : {}),
            ticket: f('ticket'),
            model: f('model'),
            query: f('query'),
            baseline: f('baseline'),
            minutes: Number(f('minutes')),
            confirm: true,
          })
        }
      >
        <Entry
          name="ticket"
          label="Ticket reference"
          max={48}
          init={demo ? (guided ? 'FM-' : 'HP-') + (401 + view.runs.length) : ''}
        />
        <Entry
          name="model"
          label="Exact model or process"
          init={guided ? view.guide?.scope : demo ? 'Atlas 40' : ''}
        />
        <Entry
          name="query"
          label="Opening observations"
          large
          min={6}
          max={1400}
          init={guided ? sample?.query : demo ? scenarios.c0.query : ''}
        />
        <Entry
          name="baseline"
          label="Your usual answer"
          large
          min={2}
          max={700}
          init={guided ? sample?.baseline : demo ? scenarios.c0.baseline : ''}
        />
        <NumberBox label="Usual review time in minutes" init={demo ? 14 : undefined} />
      </Form>
    </aside>
  )
}
export function Tickets(props: Props & { marketOnly?: boolean }) {
  const { view, save, demo } = props
  const reader = view.role === 'reader',
    owner = view.role === 'owner'
  const active = view.runs.some((r) => r.hint)
  const sample = scenario(view, demo, props.guided)
  return (
    <div className={reader && !props.marketOnly && !props.guided ? 'p-columns' : ''}>
      <section className="stack">
        {!props.marketOnly && (
          <div className="line">
            <h2>{owner ? 'Past tickets' : reader ? 'Your tickets' : 'Answers to grade'}</h2>
            {owner && view.runs.length > 0 && (
              <button
                className="link"
                onClick={() =>
                  csv(
                    [
                      [
                        'Ticket',
                        'Timestamp UTC',
                        'Model',
                        'Status',
                        'Usual minutes',
                        'Assisted minutes',
                        'Simulated USD',
                      ],
                      ...view.runs.map((r) => [
                        r.ticket,
                        new Date(r.at).toISOString(),
                        r.model,
                        r.status,
                        r.minutes,
                        r.response?.minutes ?? '',
                        r.status === 'Confirmed' ? 25 : 0,
                      ]),
                    ],
                    'Webume-ticket-summary',
                  )
                }
              >
                <Download />
                Export results
              </button>
            )}
          </div>
        )}
        {!view.runs.length && (
          <p>
            {reader
              ? 'Start with the answer you would give without seeing a clue.'
              : 'No tickets awaiting action.'}
          </p>
        )}
        {view.runs.map((r) => (
          <article className="panel pad stack" key={r.id}>
            <div className="line">
              <h3>{r.ticket}</h3>
              <Status value={r.status} />
            </div>
            <small>
              {r.model} · {date(r.at)}
            </small>
            <p>{r.query}</p>
            <dl>
              <div>
                <dt>Usual answer · {r.minutes} min</dt>
                <dd>{r.baseline}</dd>
              </div>
              {r.response && (
                <div>
                  <dt>With the clue · {r.response.minutes} min</dt>
                  <dd>{r.response.answer}</dd>
                </div>
              )}
            </dl>
            {r.reason && <small>{r.reason} No use consumed.</small>}
            {r.note && <p>{r.note}</p>}
            {r.reply && (
              <div className="p-terms stack">
                <b className="gold">Reviewer’s answer</b>
                <p>{r.reply}</p>
                <small>For this closed incident only.</small>
              </div>
            )}
            {reader &&
              r.listing &&
              r.response &&
              !r.reply &&
              ['Confirmed', 'Declined'].includes(r.status) && (
                <small>The licensed response is no longer available.</small>
              )}
            {r.hint && (
              <>
                <div className="p-terms stack">
                  <b className="gold">Licensed clue</b>
                  <p>{r.hint.clue}</p>
                  <small>Limits · {r.hint.limits}</small>
                </div>
                <Form
                  label="Lock assisted answer"
                  submit={(f) =>
                    save({
                      type: 'answer',
                      id: r.id,
                      answer: f('answer'),
                      minutes: Number(f('minutes')),
                    })
                  }
                >
                  <Entry
                    name="answer"
                    label="Your answer after seeing the clue"
                    max={700}
                    min={4}
                    large
                    init={
                      demo
                        ? r.listing
                          ? (examples[r.listing]?.assisted ?? '')
                          : props.guided
                            ? sample?.answer
                            : scenarios.c0.answer
                        : ''
                    }
                  />
                  <NumberBox label="Assisted review time in minutes" init={demo ? 7 : undefined} />
                </Form>
              </>
            )}
            {r.comparison && (
              <>
                <div className="p-terms stack">
                  <b className="gold">Source case</b>
                  <p>{r.comparison.cause}</p>
                  <small>
                    {r.comparison.evidence} · {r.comparison.limits}
                  </small>
                </div>
                <Form
                  label="Record outcome"
                  confirm={
                    r.listing
                      ? 'I compared both answers with the closed record. The reply is safe to share with this reader.'
                      : 'I independently compared both answers against the closed record.'
                  }
                  submit={(f) =>
                    save({
                      type: 'grade',
                      ...(r.listing ? { reply: f('reply') } : {}),
                      id: r.id,
                      accept: f('decision') === 'yes',
                      usual: f('usual') === 'yes',
                      note: f('note'),
                      confirm: true,
                    })
                  }
                >
                  {sample && !r.listing && (
                    <div className="p-terms">
                      <b className="gold">Fictional closed record</b>
                      <p>{sample.record}</p>
                    </div>
                  )}
                  <label>
                    Was the usual answer correct?
                    <select required name="usual" defaultValue={demo ? 'no' : ''}>
                      <option value="" disabled>
                        Choose an answer
                      </option>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </label>
                  <label>
                    Was the assisted answer correct and the clue material?
                    <select required name="decision" defaultValue={demo ? 'yes' : ''}>
                      <option value="" disabled>
                        Choose an answer
                      </option>
                      <option value="yes">Yes · simulated credit</option>
                      <option value="no">No · decline</option>
                    </select>
                  </label>
                  {r.listing && (
                    <>
                      {demo && examples[r.listing] && (
                        <p>Fictional closed record · {examples[r.listing].record}</p>
                      )}
                      <Entry
                        name="reply"
                        label="Reply to the reader"
                        min={8}
                        max={750}
                        large
                        init={demo ? examples[r.listing]?.reply : ''}
                        hint="Give the conclusion and its limits. Remove names and private evidence."
                      />
                      <small>
                        The reasoning below stays with the owner. Only the reply above is shared
                        with the reader.
                      </small>
                    </>
                  )}
                  <Note
                    init={
                      demo
                        ? r.listing
                          ? (examples[r.listing]?.record ?? '')
                          : props.guided
                            ? sample?.note
                            : 'The closed report confirmed the same lot affected both lines. The comparison changed the answer.'
                        : ''
                    }
                  />
                </Form>
              </>
            )}
          </article>
        ))}
      </section>
      {reader &&
        !props.guided &&
        !props.marketOnly &&
        (view.beta && !view.beta.allowed ? (
          <aside className="notice">
            New matches are locked. Check Private beta for the current status.
          </aside>
        ) : active ? (
          <aside className="notice">
            Finish your open answer before starting another comparison.
          </aside>
        ) : (
          <NewTicket {...props} />
        ))}
    </div>
  )
}
export function History({ view, save }: Props) {
  return (
    <div className="stack">
      <div className="line">
        <h2>Activity</h2>
        <button
          className="link"
          onClick={() =>
            csv(
              [
                ['Timestamp UTC', 'Actor', 'Action'],
                ...view.log.map((v) => [new Date(v.at).toISOString(), v.by, v.detail]),
              ],
              'Webume-organization-activity',
            )
          }
        >
          <Download />
          Export activity
        </button>
      </div>
      <div className="panel pad">
        {view.log.map((v, i) => (
          <div className="p-row" key={i}>
            <small>{new Date(v.at).toUTCString()}</small>
            <span>{v.detail}</span>
            <small>{v.by}</small>
          </div>
        ))}
      </div>
      <div className="line">
        <span>
          <ShieldCheck size={20} /> Pausing blocks all members and leaves records intact.
        </span>
        {!view.paused && (
          <Ask
            label="Pause organization"
            button="Confirm pause"
            run={() => save({ type: 'pause', paused: true })}
          />
        )}
      </div>
    </div>
  )
}
