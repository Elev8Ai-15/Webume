'use client'
import { Check, ShieldCheck } from 'lucide-react'
import type { Guide } from '@/domain/activation'
import { norm } from '@/domain/licenses'
import type { Options } from '../partners/client'
import { Form, Licenses, Members, NewTicket, Reviews, Tickets, type Props } from '../partners/forms'
import { ReaderReport, Reports } from '../partners/report'

type Context = Props & { options: Options; change: (as?: string) => void; reload: () => void }
const phases = ['Team', 'Review', 'License', 'Compare', 'Grade', 'Report']
const copy: Record<Guide['step'], [number, string, string]> = {
  paused: [0, 'Activity is paused', 'The owner can resume this team in the Organization desk.'],
  join: [
    0,
    'Accept your invitation',
    'The owner can see your email, submissions and activity. Join only if you recognize the organization.',
  ],
  member: [
    0,
    'Check the reader’s invitation',
    'The buyer must join with the invited account. Check the membership status before continuing.',
  ],
  billing: [
    0,
    'Check the first invoice',
    'This guide follows the original purchase. Check payment status, the latest verification, any holds and remaining uses.',
  ],
  qualify: [
    0,
    'Check reviewer qualifications',
    'Choose an independent reviewer who has joined. Check their experience for the exact process below.',
  ],
  source: [
    1,
    'Find a case for this process',
    'No eligible case is available for a new review. Check permissions, existing assignments and the exact process in the vault.',
  ],
  request: [
    1,
    'Choose a case',
    'Send one redacted revision to a qualified reviewer. They will check the evidence before you can issue a license.',
  ],
  review: [
    1,
    'Review the evidence',
    'Check that the evidence supports the clue and its limits. Return it if the record is incomplete.',
  ],
  issue: [
    2,
    'Set the license terms',
    'Record the agreement reference and limits. The package allowance and the license limit both apply.',
  ],
  test: [
    3,
    'Compare a closed ticket',
    'Record the usual answer first. A supported match reveals a clue and uses one match. An unmatched ticket uses none.',
  ],
  answer: [
    3,
    'Revisit the answer',
    'The original answer is locked. Consider the clue and its limits, then record a second answer and your review time.',
  ],
  grade: [
    4,
    'Check both answers',
    'Use the closed record to grade the usual answer separately from the assisted answer. Explain your judgment.',
  ],
  ended: [
    3,
    'Ticket access ended',
    'The open ticket cannot continue. Ask the owner to check the source, license and reviewer. A used match stays on the ledger.',
  ],
  result: [
    5,
    'First comparison reviewed',
    'The owner can check the result and choose whether to share a private report.',
  ],
  report: [
    5,
    'Private report available',
    'The reader can open the report, save a copy and acknowledge it.',
  ],
  received: [
    5,
    'Report acknowledged',
    'The reader has confirmed receipt. Review any follow-up request in Pilot reports.',
  ],
  wait: [
    -1,
    'Waiting for the owner',
    'No action is assigned to you right now. Refresh after the owner completes the next step.',
  ],
}
function Evidence({ outcome }: { outcome: NonNullable<Guide['outcome']> }) {
  const minutes = outcome.difference === null ? null : Number(outcome.difference.toFixed(2))
  return (
    <section className="panel pad stack fm-evidence">
      <h2>First matched ticket</h2>
      {outcome.confirmed && !outcome.usual && (
        <p>
          The reviewer found the usual answer incorrect and confirmed that the clue helped the
          reader reach the right answer on this ticket.
        </p>
      )}
      <div className="fm-outcomes">
        <div>
          <small>Usual answer</small>
          <b>{outcome.usual ? 'Correct' : 'Incorrect'}</b>
        </div>
        <div>
          <small>Assisted answer</small>
          <b>{outcome.confirmed ? 'Correct with a material clue' : 'Not confirmed'}</b>
        </div>
        <div>
          <small>Review time</small>
          <b>
            {minutes === null
              ? 'No comparison'
              : minutes === 0
                ? 'Same time'
                : Math.abs(minutes) + ' min ' + (minutes > 0 ? 'faster' : 'slower')}
          </b>
        </div>
      </div>
      <p>
        {minutes === null
          ? 'A time comparison requires both answers to pass their respective checks.'
          : 'The difference uses self-reported times for this one ticket.'}{' '}
        One exercise cannot establish financial savings. The report below covers this reader’s full
        team history.
      </p>
    </section>
  )
}
export function Steps({ view: v, save, demo, options, change, reload }: Context) {
  const g = v.guide
  if (!g)
    return (
      <p className="notice">
        This guide is for approved customer requests and their assigned team. Open the Organization
        desk for other workflows.
      </p>
    )
  const { step, next, scope, target } = g
  const [index, title, detail] = copy[step]
  const handoff = next !== v.role && step !== 'paused' && step !== 'ended' && step !== 'received'
  const owner = v.role === 'owner'
  const reader = v.role === 'reader'
  const assigned = next === v.role
  const props = { view: v, save, demo, guided: true }
  const sub = {
    ...v,
    runs: v.runs.filter((r) => r.id === target),
    grants: v.grants.filter((r) => r.id === target),
    sources: v.sources.filter((c) => scope && norm(c.model) === norm(scope)),
  }
  const latest = v.runs[0]
  const reports = {
    view: v.recipients ? { ...v, recipients: v.recipients.filter((x) => x.id === target) } : v,
    save,
    demo,
    options,
  }
  const oldReport = v.recipients?.find((x) => x.id === target && x.report && !x.expired)
  return (
    <>
      {index >= 0 && (
        <ol className="fm-progress" aria-label="First match progress">
          {phases.map((p, i) => {
            const done = i < index || step === 'received'
            return (
              <li
                key={p}
                className={done ? 'done' : ''}
                aria-current={!done && i === index ? 'step' : undefined}
              >
                <span>{done ? <Check size={15} aria-label="Complete" /> : i + 1}</span>
                {p}
              </li>
            )
          })}
        </ol>
      )}
      <section className="fm-next line" aria-live="polite">
        <div>
          <div className="eyebrow">
            {step === 'received'
              ? 'Complete'
              : step === 'paused' || step === 'ended'
                ? 'On hold'
                : handoff
                  ? 'Next · ' + next
                  : 'Your turn'}
            {scope ? ' · ' + scope : ''}
          </div>
          <h2>{title}</h2>
          <p>{detail}</p>
          {handoff && !demo && <p>Waiting for the {next}. Each person signs in separately.</p>}
        </div>
        {handoff &&
          (demo && (next === 'owner' || g.as) ? (
            <button className="btn" onClick={() => change(next === 'owner' ? undefined : g.as)}>
              Switch to {next}
            </button>
          ) : (
            <button className="btn ghost" onClick={reload}>
              Check progress
            </button>
          ))}
      </section>
      {step === 'join' && (
        <section className="panel pad">
          <Form
            label="Accept invitation"
            confirm="I recognize this organization and accept this role."
            submit={() => save({ type: 'join', confirm: true })}
          />
        </section>
      )}
      {step === 'billing' && (
        <div className="actions">
          {owner && (
            <a className="btn" href={'/revenue?mode=' + options.mode + '&org=' + v.id}>
              Check billing
            </a>
          )}
          <a className="link" href={demo ? '/plans?mode=sample&desk=owner' : '/plans'}>
            Open requests
          </a>
        </div>
      )}
      {(step === 'member' || step === 'qualify') && owner && <Members {...props} />}
      {step === 'source' && owner && (
        <a className="link" href={'/?mode=' + options.mode + '#vault'}>
          Open knowledge vault
        </a>
      )}
      {(step === 'request' || step === 'issue') && owner && (
        <Licenses
          {...props}
          view={sub}
          preferred={target ?? ''}
          members={'/partners?mode=' + options.mode + '&org=' + v.id + '&tab=members'}
        />
      )}
      {step === 'review' && assigned && <Reviews {...props} view={sub} />}
      {step === 'test' && reader && (
        <>
          {latest?.status === 'No match' && (
            <p className="notice">
              No match for {latest.ticket}. {latest.reason} No use consumed. Use a new reference for
              your next ticket.
            </p>
          )}
          <NewTicket {...props} />
        </>
      )}
      {(step === 'answer' || step === 'grade') && assigned && <Tickets {...props} view={sub} />}
      {owner && g.outcome && (
        <>
          <Evidence outcome={g.outcome} />
          <a
            className="link"
            href={
              '/retention?mode=' +
              (demo ? 'sample' : 'personal') +
              '&org=' +
              encodeURIComponent(v.id)
            }
          >
            Manage follow-ups
          </a>
          {step === 'result' && oldReport && (
            <p className="notice">
              An older report is still active. Withdraw it before sharing this comparison.
            </p>
          )}
          <Reports {...reports} selected={target ?? ''} />
        </>
      )}
      {reader && (step === 'report' || step === 'received') && (
        <ReaderReport {...props} options={options} />
      )}
      <small className="fm-foot">
        <ShieldCheck size={17} />
        {demo
          ? 'Sample only. You play each role. Records, payments and credits are fictional.'
          : 'Use redacted, closed records only. All payments and credits are test amounts.'}
      </small>
    </>
  )
}
