import { useState } from 'react'
import { categories } from '@/domain/market'
import { Form, Status, type Props } from '../partners/forms'
export function Listings({ view: v, save, demo }: Props) {
  const [editing, edit] = useState('')
  const grants = v.grants.filter((g) => !g.contributed && (g.listing || g.status === 'Active'))
  return (
    <section className="stack">
      <div className="line">
        <h2>Manage listings</h2>
        <a
          className="link"
          href={'/partners?mode=' + (demo ? 'sample' : 'personal') + '&org=' + v.id}
        >
          Review licenses
        </a>
      </div>
      <p>
        Only joined readers at {v.name} can browse your listings. Write a new summary without names,
        interview details or the solution. Listed licenses require a funded package. Hiding a
        listing stops new matches on that license. Revoke the license in Organizations to stop
        existing access.
      </p>
      {!grants.length && (
        <div className="panel pad stack">
          <h3>No eligible licenses</h3>
          <p>
            Submit a case in the studio, assign a qualified reviewer in Organizations and activate
            the approved revision. Then return here to list it.
          </p>
        </div>
      )}
      {grants.map((g) => (
        <article key={g.id} className="panel pad stack">
          <div className="line">
            <h3>{g.title}</h3>
            <Status value={g.status} />
          </div>
          <small>
            Private source · Revision {g.revision} · {g.model}
          </small>
          {g.listing ? (
            <>
              <div className="p-terms stack">
                <small>
                  {g.status === 'Active' ? 'Listed' : 'Unavailable'} · {g.listing.category}
                </small>
                <b>{g.listing.headline}</b>
                <p>{g.listing.overview}</p>
              </div>
              <button
                className="btn ghost"
                onClick={() => {
                  edit('')
                  save({ type: 'hideListing', id: g.id })
                }}
              >
                Hide listing
              </button>
            </>
          ) : editing === g.id ? (
            <>
              <Form
                label="Publish to readers"
                confirm={
                  'I have permission to share this summary and the scope “' +
                  g.model +
                  '” with this organization.'
                }
                submit={(f) =>
                  save({
                    type: 'publishListing',
                    id: g.id,
                    headline: f('headline'),
                    overview: f('overview'),
                    category: f('category') as (typeof categories)[number],
                    confirm: true,
                  })
                }
              >
                <label>
                  Listing title
                  <input name="headline" required minLength={6} maxLength={90} />
                </label>
                <label>
                  Summary for buyers
                  <textarea name="overview" rows={3} required minLength={20} maxLength={320} />
                </label>
                <label>
                  Category
                  <select name="category">
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </Form>
              <button className="link" onClick={() => edit('')}>
                Cancel listing
              </button>
            </>
          ) : (
            <button className="btn" onClick={() => edit(g.id)}>
              Create listing
            </button>
          )}
        </article>
      ))}
    </section>
  )
}
