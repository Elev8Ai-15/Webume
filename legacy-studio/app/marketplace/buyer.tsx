import { useState } from 'react'
import { BadgeCheck, Check, Search, ShieldCheck, X, PackageOpen } from 'lucide-react'
import { plans, type Plan } from '@/domain/billing'
import { Form, Status, Tickets, type Props, type View } from '../partners/forms'
import { date } from '../shared'
import { Study } from './art'
import { examples } from './examples'
type Item = View['market']['listings'][number]
type BuyerProps = Props & { go: (page: string) => void; switchRole: (id: string) => void }
export function Catalog({
  view,
  go,
  search,
  filter,
  setFilter,
  setSearch,
}: {
  view: View
  go: (page: string) => void
  search: string
  filter: string
  setFilter: (v: string) => void
  setSearch: (v: string) => void
}) {
  const { listings } = view.market
  const choices = ['All', ...new Set(listings.map((i) => i.category))]
  const items = listings.filter(
    (i) =>
      (filter === 'All' || filter === i.category) &&
      search
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((term) =>
          [i.headline, i.overview, i.model, i.category].join(' ').toLowerCase().includes(term),
        ),
  )
  if (!listings.length)
    return (
      <div className="panel pad stack">
        <PackageOpen className="gold" />
        <h2>No active listings</h2>
        <p>
          Ask the organization owner to list a reviewed and licensed case. Previous questions remain
          in your history.
        </p>
      </div>
    )
  return (
    <>
      <div className="m-filters">
        <div className="m-search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Search expertise"
            placeholder="Search by issue or process"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear search">
              <X size={18} />
            </button>
          )}
        </div>
        <div className="actions" role="group" aria-label="Filter expertise">
          {choices.map((c) => (
            <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="line">
        <small aria-live="polite">
          {items.length} {items.length === 1 ? 'case' : 'cases'} available
        </small>
        <small>
          <ShieldCheck size={17} /> Reviewed and licensed
        </small>
      </div>
      <section className="m-shelf" aria-label="Reviewed cases">
        {items.map((i) => (
          <button
            key={i.id}
            className="panel m-card"
            onClick={() => go('case/' + i.id)}
            aria-label={'Open ' + i.headline}
          >
            <Study {...i} />
            <span className="m-text">
              <span className="m-kicker">{i.category}</span>
              <span className="m-headline">{i.headline}</span>
              <span className="m-desc">{i.overview}</span>
              <span className="m-foot">
                <span>{i.model}</span>
                <b>View case</b>
              </span>
            </span>
          </button>
        ))}
      </section>
      {!items.length && (
        <div className="panel pad stack">
          <h2>No cases match that search</h2>
          <button
            className="link"
            onClick={() => {
              setFilter('All')
              setSearch('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  )
}

function Access({ view: v, item, demo, save, go }: BuyerProps & { item: Item }) {
  const [plan, choose] = useState<Plan>('pilot')
  const pending = v.market.orders.some((x) => x.status === 'Requested')
  if (!v.market.canOrder || pending)
    return (
      <div className="stack">
        <h2>{pending ? 'Access requested' : 'Package unavailable'}</h2>
        <p>
          {pending
            ? 'The owner can review your request in the marketplace.'
            : 'Ask your organization owner to check your package and payment status.'}
        </p>
        <button className="btn ghost" onClick={() => go('access')}>
          Check access
        </button>
      </div>
    )
  return (
    <div className="stack">
      <h2>Choose a package</h2>
      <p>
        Matches are shared across {v.name}. Each case has its own license limit. Browsing is free.
      </p>
      <Form
        key={plan}
        label={
          demo
            ? 'Simulate ' + plans[plan].label + ' checkout'
            : 'Request ' + plans[plan].label + ' access'
        }
        confirm={
          demo
            ? 'I understand this is a simulation. No money will move.'
            : 'Send this test request to the organization owner. No payment will be taken.'
        }
        submit={() =>
          save({ type: 'order', listing: item.id, plan, simulate: demo, confirm: true })
        }
      >
        <fieldset className="m-plans">
          <legend>Test pricing in USD</legend>
          {(['pilot', 'team'] as const).map((k) => (
            <label key={k} className={plan === k ? 'selected' : ''}>
              <input
                type="radio"
                name="plan"
                value={k}
                checked={plan === k}
                onChange={() => choose(k)}
              />
              <span>
                <b>{plans[k].label}</b>
                <small>
                  {plans[k].uses} matches · {k === 'pilot' ? '30 days' : 'renews monthly'}
                </small>
              </span>
              <strong>
                ${plans[k].cents / 100}
                <small>{k === 'pilot' ? 'once' : 'monthly'}</small>
              </strong>
            </label>
          ))}
        </fieldset>
      </Form>
      {demo && (
        <button
          className="link"
          onClick={() =>
            save({ type: 'order', listing: item.id, plan, simulate: false, confirm: true })
          }
        >
          Request owner approval instead
        </button>
      )}
    </div>
  )
}
export function Detail(props: BuyerProps & { item: Item }) {
  const { item: i, view: v, demo, save } = props
  const ex = demo ? examples[i.id] : undefined
  return (
    <div className="m-detail">
      <section className="panel">
        <Study {...i} />
        <div className="pad stack">
          <span className="m-kicker">
            {i.category} · {i.model}
          </span>
          <h2>{i.headline}</h2>
          <p>{i.overview}</p>
          <small>
            <BadgeCheck size={18} /> Revision {i.revision} reviewed {date(i.reviewed)}
          </small>
          <small>
            {i.remaining} licensed uses remaining through {date(i.until)}. The package balance also
            applies.
          </small>
          <p className="m-note">
            For closed incidents only. A match reveals a clue and its limits. A reviewer checks your
            conclusion against the closed record before sending a reply.
          </p>
        </div>
      </section>
      <section className="panel pad">
        {!v.market.funded ? (
          <Access {...props} />
        ) : (
          <div className="stack">
            <h2>Check a past incident</h2>
            <p>
              Enter your original assessment first. Leave out names, customer details and
              confidential records. The owner and assigned reviewer can see your submission.
            </p>
            <Form
              label="Lock and compare"
              confirm="This closed incident is approved for review. A match uses one credit. An unsupported question uses none."
              submit={(f) =>
                save({
                  type: 'test',
                  listing: i.id,
                  model: i.model,
                  ticket: f('ticket'),
                  query: f('query'),
                  baseline: f('baseline'),
                  minutes: Number(f('minutes')),
                  confirm: true,
                })
              }
            >
              <label>
                Ticket reference
                <input
                  required
                  name="ticket"
                  maxLength={48}
                  placeholder="Internal code only"
                  defaultValue={ex ? 'NS-' + (101 + v.runs.length) : ''}
                />
              </label>
              <label>
                What happened?
                <textarea
                  name="query"
                  rows={3}
                  required
                  minLength={6}
                  maxLength={1400}
                  placeholder="Describe the symptoms and one distinguishing observation."
                  defaultValue={ex?.query}
                />
              </label>
              <label>
                Original assessment
                <textarea
                  name="baseline"
                  rows={2}
                  required
                  minLength={2}
                  maxLength={700}
                  defaultValue={ex?.first}
                />
              </label>
              <label>
                Original review time in minutes
                <input
                  type="number"
                  name="minutes"
                  min="0"
                  step="any"
                  max="10000"
                  required
                  defaultValue={ex ? 15 : undefined}
                />
              </label>
            </Form>
          </div>
        )}
      </section>
    </div>
  )
}
export function Questions({ view, demo, save, switchRole, go }: BuyerProps) {
  const runs = view.runs.filter((x) => x.listing)
  if (!runs.length)
    return (
      <div className="panel pad stack">
        <h2>{view.role === 'reader' ? 'No questions yet' : 'No questions awaiting review'}</h2>
        {view.role === 'reader' && (
          <button className="link" onClick={() => go('browse')}>
            Browse cases
          </button>
        )}
      </div>
    )
  return (
    <div className="m-questions stack">
      <h2>{view.role === 'reader' ? 'My questions' : 'Questions to review'}</h2>
      {runs.map((r) => (
        <section key={r.id} className="stack">
          <Tickets view={{ ...view, runs: [r] }} demo={demo} save={save} marketOnly />
          {r.status === 'Awaiting grade' && view.role === 'reader' && (
            <div className="p-tour">
              <p>
                Your assessment is locked.{' '}
                {demo
                  ? 'Switch roles to check the fictional record.'
                  : 'Refresh after the reviewer has replied.'}
              </p>
              {demo && r.sampleReviewer && (
                <button className="btn" onClick={() => switchRole(r.sampleReviewer!)}>
                  Review sample answer
                </button>
              )}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
export function Orders({ view: v, save, go, demo }: BuyerProps) {
  const owner = v.role === 'owner'
  return (
    <section className="stack">
      <h2>{owner ? 'Package requests' : 'Your access'}</h2>
      {!owner && (
        <div className="panel pad stack">
          <h3>{v.market.plan ? plans[v.market.plan].label + ' package' : 'No package yet'}</h3>
          {v.usage ? (
            <p>
              {v.usage.state} · {v.usage.remaining} of {v.usage.uses} matches remaining{' '}
              {v.usage.until ? 'through ' + date(v.usage.until) : ''}
            </p>
          ) : (
            <p>Choose a case to see packages for your organization.</p>
          )}
          <button className="link" onClick={() => go('browse')}>
            Browse cases
          </button>
        </div>
      )}
      {!v.market.orders.length && <small>No package requests yet.</small>}
      {v.market.orders.map((o) => (
        <article className="panel pad stack" key={o.id}>
          <div className="line">
            <h3>
              {plans[o.plan].label} · ${plans[o.plan].cents / 100}{' '}
              {o.plan === 'team' ? 'monthly' : 'once'}
            </h3>
            <Status value={o.status} />
          </div>
          <p>
            {o.headline ?? 'Listing unavailable'} · {date(o.at)} {o.by && '· ' + o.by}
          </p>
          {o.status === 'Requested' && (
            <div className="actions">
              {owner ? (
                <>
                  {v.market.canOrder ? (
                    <button
                      className="btn"
                      onClick={() =>
                        save({ type: 'resolveOrder', id: o.id, accept: true, confirm: true })
                      }
                    >
                      Create test invoice
                    </button>
                  ) : (
                    <small>Check the organization’s current package before invoicing.</small>
                  )}
                  <button
                    className="btn ghost"
                    onClick={() =>
                      save({ type: 'resolveOrder', id: o.id, accept: false, confirm: true })
                    }
                  >
                    Decline request
                  </button>
                </>
              ) : (
                <button
                  className="btn ghost"
                  onClick={() => save({ type: 'cancelOrder', id: o.id })}
                >
                  Cancel request
                </button>
              )}
            </div>
          )}
          {o.status === 'Open' && (
            <small>Waiting for the owner to settle the test invoice in Revenue.</small>
          )}
          {o.status === 'Active' && (
            <small>
              <Check size={16} /> Available across this organization
            </small>
          )}
        </article>
      ))}
      {(owner || demo) && (v.id !== 'market-sample' || v.usage || v.market.orders.length > 0) && (
        <a
          className="link"
          href={'/revenue?mode=' + (demo ? 'sample' : 'personal') + '&org=' + v.id}
        >
          Open revenue desk
        </a>
      )}
    </section>
  )
}
