'use client'
import { useState } from 'react'
import { Store, PackageOpen, CheckCircle2, RotateCcw, Files } from 'lucide-react'

const cases = {
  retail: {
    label: 'Retail',
    title: 'The count was short by twelve.',
    incident:
      'At closing, the system showed twelve more units than the stockroom team could find. The discrepancy appeared just as the day and night shifts crossed over.',
    options: [
      'A carton went missing',
      'A transfer was recorded twice',
      'An online return was still pending',
    ],
    answer: 1,
    role: 'District manager',
    clue: 'I used to lay the two shifts’ transfer logs side by side. The same transfer number showed up twice, a minute apart.',
    evidence: 'The closing report',
    resolution:
      'Both shifts entered the same twelve-unit transfer. Removing the second entry brought the recorded count back to the physical count.',
    limit:
      'An outstanding return would change the comparison. The case only applies after returns are reconciled.',
  },
  packaging: {
    label: 'Packaging',
    title: 'A seam split on two lines.',
    incident:
      'Operators on one shift found split seams on newly packed cartons. A roller looked worn. Then a second line reported exactly the same crease.',
    options: [
      'The carton stock changed',
      'One roller wore down',
      'The second shift used a different setting',
    ],
    answer: 0,
    role: 'Packaging specialist',
    clue: 'I tracked the creases by supplier lot. The lot moved from line one to line two, and the crease went with it.',
    evidence: 'The lot comparison',
    resolution:
      'The closed investigation traced the failures to a variation in the carton stock. Both lines ran cleanly with a different lot.',
    limit:
      'Compare the same stock and line configuration. A similar crease on unrelated equipment needs separate evidence.',
  },
} as const
export type Example = keyof typeof cases
export function Lab({
  complete,
  plans,
  replay = false,
}: {
  complete?: (e: Example) => void
  plans: () => void
  replay?: boolean
}) {
  const [key, choose] = useState<Example>('retail')
  const [first, initial] = useState<number>()
  const [final, finish] = useState<number>()
  const c = cases[key]
  const reset = (k: Example) => {
    choose(k)
    initial(undefined)
    finish(undefined)
  }
  const step = final !== undefined ? 'Record' : first !== undefined ? 'Clue' : 'Incident'
  return (
    <section className="dc-lab" id="example" tabIndex={-1} aria-labelledby="example-heading">
      <div className="dc-title">
        <div>
          <div className="dc-caption">Interactive demo · Fictional cases</div>
          <h2 id="example-heading">
            What would you <em>notice?</em>
          </h2>
        </div>
        <div className="dc-switch" role="group" aria-label="Choose a case">
          {(['retail', 'packaging'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={key === k}
              onClick={() => {
                if (key !== k) reset(k)
              }}
            >
              {k === 'retail' ? <Store /> : <PackageOpen />}
              {cases[k].label}
            </button>
          ))}
        </div>
      </div>
      <div className="dc-case">
        <div className="dc-story">
          <div className="dc-progress">
            {['Incident', 'Clue', 'Record'].map((s) => (
              <span key={s} aria-current={step === s ? 'step' : undefined}>
                {s}
              </span>
            ))}
          </div>
          <h3>{c.title}</h3>
          <p>{c.incident}</p>
          {first !== undefined && (
            <figure>
              <blockquote>“{c.clue}”</blockquote>
              <figcaption>{c.role} · Fictional interview</figcaption>
            </figure>
          )}
          {first === undefined && (
            <small>
              Your choices stay on this page. Try a first answer, read the clue, then check the
              original record.
            </small>
          )}
        </div>
        <div className="dc-decision">
          <div aria-live="polite" aria-atomic="true">
            {final === undefined ? (
              <>
                <div className="dc-caption">
                  {first === undefined ? 'Your first impression' : 'Your second look'}
                </div>
                <h3>
                  {first === undefined
                    ? 'What caused the problem?'
                    : 'After the clue, which answer fits?'}
                </h3>
              </>
            ) : (
              <>
                <div className="dc-caption">
                  <Files />
                  {c.evidence}
                </div>
                <h3>
                  {final === c.answer
                    ? first === final
                      ? 'Your first instinct held up.'
                      : 'The clue changed your answer.'
                    : 'The record points elsewhere.'}
                </h3>
                <p>{c.resolution}</p>
              </>
            )}
          </div>
          {final === undefined ? (
            <div className="dc-choices">
              {c.options.map((answer, i) => (
                <button
                  key={answer}
                  onClick={() => {
                    if (first === undefined) initial(i)
                    else {
                      finish(i)
                      complete?.(key)
                    }
                  }}
                >
                  <span>
                    {answer}
                    {first === i && <small>Your first answer</small>}
                  </span>
                  <i aria-hidden />
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="dc-result">
                {[first!, final].map((n, i) => (
                  <div key={i}>
                    <small>{i === 0 ? 'First answer' : 'After the clue'}</small>
                    <b>
                      {c.options[n]}{' '}
                      {n === c.answer && <CheckCircle2 aria-label="Matches the record" />}
                    </b>
                  </div>
                ))}
              </div>
              <small>{c.limit}</small>
              <div className="actions">
                <button className="btn" onClick={plans}>
                  {replay ? 'Return to request' : 'Compare plans'}
                </button>
                <button
                  className="link"
                  onClick={() => reset(key === 'retail' ? 'packaging' : 'retail')}
                >
                  Try the other case
                </button>
              </div>
            </>
          )}
          {first !== undefined && (
            <button className="link dc-restart" onClick={() => reset(key)}>
              <RotateCcw /> Restart case
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
