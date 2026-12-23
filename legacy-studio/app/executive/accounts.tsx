import { useState } from 'react'
import type { ExecutiveSnapshot } from '@/domain/executive'
import { date, dollars } from '../shared'
import { link } from './overview'

const filters = [
  'All organizations',
  'Monthly recurring',
  'Repeat customers',
  'Ending in 7 days',
  'Due or waiting',
  'Needs attention',
] as const
type Filter = (typeof filters)[number]
export function Accounts({ data: s }: { data: ExecutiveSnapshot }) {
  const [query, search] = useState('')
  const [filter, select] = useState<Filter>('All organizations')
  const rows = s.teams.filter((t) => {
    if (!t.name.toLowerCase().includes(query.trim().toLowerCase())) return false
    switch (filter) {
      case 'Monthly recurring':
        return !!t.monthly
      case 'Repeat customers':
        return t.terms >= 2
      case 'Ending in 7 days':
        return t.ending
      case 'Due or waiting':
        return !!t.due
      case 'Needs attention':
        return s.alerts.some((a) => a.org === t.id)
      default:
        return true
    }
  })
  return (
    <section className="ex-card ex-accounts">
      <div className="ex-line">
        <div>
          <h2>Organizations</h2>
          <small role="status">
            Showing {rows.length} of {s.teams.length} · Filters apply here only
          </small>
        </div>
        <div className="actions">
          <input
            type="search"
            aria-label="Search organizations"
            placeholder="Search organizations"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Organization filter"
            value={filter}
            onChange={(e) => select(e.target.value as Filter)}
          >
            {filters.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
      </div>
      {!rows.length && (
        <div className="ex-line">
          <p>No organizations match.</p>
          <button
            className="link"
            onClick={() => {
              select('All organizations')
              search('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {rows.length > 0 && (
        <div className="ex-table" role="list" aria-label="Organizations by gross collections">
          {rows.map((t) => (
            <div className="ex-row" role="listitem" key={t.id}>
              <div>
                <b>{t.name}</b>
                <small>
                  {t.paused ? 'Paused' : (t.status ?? 'No paid term')} · {t.terms} paid{' '}
                  {t.terms === 1 ? 'term' : 'terms'}
                </small>
              </div>
              <div>
                {t.plan ? t.plan + ' · ' + t.state : 'No package'}
                <small>
                  {t.until
                    ? date(t.until) + ' UTC' + (t.stop && t.plan === 'Team' ? ' · Renewal off' : '')
                    : 'No end date'}
                </small>
              </div>
              <div>
                {dollars(t.gross)} collected<small>{dollars(t.monthly)} monthly</small>
              </div>
              <div>
                {t.confirmed} of {t.reviewed}
                <small>Reviews confirmed</small>
              </div>
              <div className="actions">
                <a href={link(s, 'revenue', t.id)} className="link">
                  Revenue
                </a>
                {t.status ? (
                  <a href={link(s, 'retention', t.id)} className="link">
                    Retention
                  </a>
                ) : (
                  <a href={link(s, 'partners', t.id)} className="link">
                    Team
                  </a>
                )}
                {t.renewal && (
                  <a href={link(s, 'renewals', t.id)} className="link">
                    Renewal
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
