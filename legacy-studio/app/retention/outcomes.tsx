import type { Customer, RetentionSnapshot } from '@/domain/retention'
import { date, csv } from '../shared'

export function exportSummary(state: RetentionSnapshot) {
  csv(
    [
      [
        'Workspace',
        'As of UTC',
        'Account',
        'Health',
        'Plan',
        'Term state',
        'Term end UTC',
        'Matched',
        'Allowance',
        'Graded',
        'Confirmed',
        'Paired comparisons',
        'Median difference (minutes)',
        'Eligible paid terms',
        'Open follow-ups',
        'Due or waiting',
        'Action',
      ],
      ...state.teams.map((t) => [
        state.mode,
        state.today,
        t.term?.number ?? 'No invoice',
        t.action.status,
        t.term?.plan ?? '',
        t.term?.state ?? '',
        t.term?.until ? new Date(t.term.until).toISOString() : '',
        t.evidence.total,
        t.term?.uses ?? '',
        t.evidence.graded,
        t.evidence.confirmed,
        t.evidence.paired,
        t.evidence.difference ?? '',
        t.history.length,
        t.open,
        t.due,
        t.action.title,
      ]),
    ],
    'Webume-retention',
  )
}
export function Outcomes({ team: t }: { team: Customer }) {
  const e = t.evidence
  const d = e.difference === null ? null : Number(e.difference.toFixed(2))
  return (
    <section className="rt-section stack">
      <h3>Latest invoice outcomes</h3>
      {!t.eligible && (
        <p>Historical activity only. This invoice is excluded from paid-term totals.</p>
      )}
      <div className="rt-numbers">
        <div>
          <small>Usual answer correct</small>
          <b>{e.graded ? e.usual + ' of ' + e.graded : 'No grade'}</b>
        </div>
        <div>
          <small>Clue confirmed useful</small>
          <b>{e.graded ? e.confirmed + ' of ' + e.graded : 'No grade'}</b>
        </div>
        <div>
          <small>Awaiting a grade</small>
          <b>{e.ungraded}</b>
        </div>
      </div>
      <p>
        A confirmation requires both a correct assisted answer and a clue that made a difference.
        The usual answer is judged for correctness alone. These counts measure different things.
      </p>
      <div className="rt-compare">
        <h3>
          {d === null
            ? 'No paired timing yet'
            : d === 0
              ? 'Same median review time'
              : Math.abs(d) + ' min ' + (d > 0 ? 'faster' : 'slower') + ' with a clue'}
        </h3>
        <p>
          {d === null
            ? 'Only tickets passing both checks qualify for a time comparison.'
            : 'Median of ' +
              e.paired +
              ' paired time ' +
              (e.paired === 1 ? 'difference' : 'differences') +
              '. Times are self-reported.'}{' '}
          This exercise cannot establish financial savings.
        </p>
      </div>
      <small>
        Only matches charged against this invoice are included. Reader reports cover each reader’s
        full team history.
      </small>
    </section>
  )
}
export function Terms({ team: t }: { team: Customer }) {
  return (
    <section className="rt-section stack">
      <div className="line">
        <h3>Paid terms</h3>
        <span className="rt-badge">{t.history.length} eligible</span>
      </div>
      {t.history.length > 0 ? (
        <div tabIndex={0} role="region" aria-label="Paid term history" className="rt-table">
          <table>
            <thead>
              <tr>
                {['Term', 'Paid (UTC)', 'Used', 'Graded', 'Confirmed'].map((x) => (
                  <th key={x} scope="col">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.history.map((x, i) => (
                <tr key={i}>
                  <th scope="row">
                    {x.plan}
                    <small>{x.number}</small>
                  </th>
                  <td>{date(x.paid)}</td>
                  <td>
                    {x.matched} of {x.uses}
                  </td>
                  <td>{x.reviewed}</td>
                  <td>{x.confirmed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No eligible paid terms yet.</p>
      )}
      <p>
        Two or more paid terms count as repeat business, including a second Pilot or a paid Team
        renewal. An intention, an unpaid invoice or an enabled subscription alone never counts.
      </p>
      <small>
        Voids, failed checks, refunds and disputes are excluded. All amounts and terms are for
        testing.
      </small>
    </section>
  )
}
