import { useState } from 'react'
import {
  ArrowUpRight,
  CircleAlert,
  ArrowRight,
  Landmark,
  ChartNoAxesCombined,
  Users,
  Gem,
} from 'lucide-react'
import type { ExecutiveSnapshot, WindowDays } from '@/domain/executive'
import { date, dollars } from '../shared'

type Props = { data: ExecutiveSnapshot }
export const link = (s: ExecutiveSnapshot, desk: string, org?: string) =>
  '/' +
  desk +
  '?mode=' +
  s.mode +
  (desk === 'plans' ? '&desk=owner' : '') +
  (org ? '&org=' + encodeURIComponent(org) : '')
export function Indicators({ data: s }: Props) {
  const m = s.totals,
    r = s.retention
  const list = [
    {
      icon: Landmark,
      name: 'Collected',
      amount: dollars(m.gross),
      detail: dollars(m.refunds) + ' refunded',
      href: link(s, 'revenue') + '&tab=reports',
    },
    {
      icon: ChartNoAxesCombined,
      name: 'Monthly recurring',
      amount: dollars(m.monthly),
      detail: m.renewing + ' renewing · ' + m.stopping + ' stopping',
      href: link(s, 'revenue') + '&tab=reports',
    },
    {
      icon: Users,
      name: 'Paid customers',
      amount: r.paid,
      detail: r.repeat + ' repeat · ' + r.ending + ' ending soon',
      href: link(s, 'retention'),
    },
    {
      icon: Gem,
      name: 'Royalties earned',
      amount: dollars(m.contributor + m.owner),
      detail: dollars(m.contributor) + ' for contributors',
      href: '#royalties',
    },
  ]
  return (
    <section className="ex-indicators" aria-label="Portfolio totals">
      <div className="ex-grid">
        {list.map(({ icon: Icon, name, amount, detail, href }) => (
          <a key={name} href={href}>
            <div>
              <Icon size={17} />
              {name}
              <ArrowUpRight size={15} />
            </div>
            <strong>{amount}</strong>
            <small>{detail}</small>
          </a>
        ))}
      </div>
    </section>
  )
}
const short = (at: number) =>
  new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export function Trend({
  data: s,
  days,
  onChange,
}: Props & { days: WindowDays; onChange: (n: WindowDays) => void }) {
  const p = s.periods[days]
  const max = Math.max(1, ...p.bars.map((b) => b.cents))
  const [active, pick] = useState<number>()
  const selected = active === undefined ? undefined : p.bars[active]
  const diff = p.current - p.previous
  return (
    <section className="ex-card ex-chart">
      <div className="ex-line">
        <h2>Collections</h2>
        <div className="ex-window" role="group" aria-label="Collections period">
          {([7, 30, 90] as const).map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => {
                pick(undefined)
                onChange(n)
              }}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="ex-total">{dollars(p.current)}</div>
      <small>
        {short(p.start)} – {date(s.at)} UTC ·{' '}
        {p.previous === 0
          ? 'Prior period ' + dollars(0)
          : diff === 0
            ? 'Unchanged'
            : dollars(Math.abs(diff)) +
              (diff > 0 ? ' more' : ' less') +
              ' than ' +
              dollars(p.previous) +
              ' previously'}
      </small>
      <div className="ex-bars" role="group" aria-label="Gross payments by interval">
        {p.bars.map((b, i) => (
          <button
            key={b.start}
            aria-pressed={active === i}
            onClick={() => pick(active === i ? undefined : i)}
            aria-label={
              short(b.start) +
              (days === 7 ? '' : ' through ' + short(b.end)) +
              ' · ' +
              dollars(b.cents) +
              ' · ' +
              b.count +
              (b.count === 1 ? ' payment' : ' payments')
            }
          >
            <span className="ex-track">
              <span style={{ height: (100 * b.cents) / max + '%' }} />
            </span>
            <span className="ex-tick">{short(b.start)}</span>
          </button>
        ))}
      </div>
      <small className="ex-detail" role="status">
        {selected
          ? short(selected.start) +
            (days === 7 ? '' : ' – ' + short(selected.end)) +
            ' · ' +
            dollars(selected.cents) +
            ' · ' +
            selected.count +
            (selected.count === 1 ? ' payment' : ' payments')
          : 'Select a bar to inspect gross payments. Today is partial.'}
      </small>
      <small>
        Only this chart changes with the date range. Comparison uses the same elapsed time in UTC.
      </small>
    </section>
  )
}
export function Priorities({ data: s }: Props) {
  const [all, expand] = useState(false)
  return (
    <section className="ex-card">
      <div className="ex-line">
        <h2>Action queue</h2>
        <span className="ex-count">
          <CircleAlert size={16} /> {s.alerts.length}
        </span>
      </div>
      {!s.alerts.length && (
        <p>
          No actions flagged in this snapshot. <a href={link(s, 'launch')}>Review launch checks</a>
        </p>
      )}
      {s.alerts.slice(0, all ? undefined : 4).map((a, i) => (
        <a key={i} className="ex-alert" href={link(s, a.desk, a.org)}>
          <span>
            <small>
              <b data-priority={a.priority}>{a.priority}</b> ·{' '}
              {s.teams.find((t) => t.id === a.org)?.name ?? 'Sales desk'}
            </small>
            {a.title}
          </span>
          <ArrowRight size={17} />
        </a>
      ))}
      {s.alerts.length > 4 && (
        <button className="link" aria-expanded={all} onClick={() => expand(!all)}>
          {all ? 'Show fewer actions' : 'Show all ' + s.alerts.length + ' actions'}
        </button>
      )}
    </section>
  )
}
export function Performance({ data: s }: Props) {
  const {
    totals: m,
    sales: { metrics: f, channels },
    retention: r,
  } = s
  const funnel = [
    ['Saved plans', f.saved],
    ['Requests', f.requested],
    ['Approved', f.approved],
    ['Funded', f.funded],
    ['First match', f.used],
  ] as const
  return (
    <div className="ex-three">
      <section className="ex-card">
        <h2>Acquisition</h2>
        <p>
          {f.rate === undefined ? 'No requests yet' : f.rate + '% of requests funded'} ·{' '}
          {dollars(f.cents)} in first orders
        </p>
        {funnel.map(([label, n]) => (
          <div className="ex-step" key={label}>
            <span>{label}</span>
            <progress aria-label={label} value={n} max={Math.max(f.saved, 1)} />
            <b>{n}</b>
          </div>
        ))}
        <small>Funded first orders by channel</small>
        {channels
          .filter((c) => c.saved)
          .map((c) => (
            <div key={c.source} className="ex-line">
              <span>{c.source}</span>
              <b>
                {c.funded} of {c.requested} {c.requested === 1 ? 'request' : 'requests'}
              </b>
            </div>
          ))}
        <a className="link" href={link(s, 'plans')}>
          Sales desk <ArrowUpRight />
        </a>
      </section>
      <section className="ex-card">
        <h2>Customer outcomes</h2>
        <p>
          {r.paid
            ? 'Customers with two or more qualifying terms · ' + r.repeat + ' of ' + r.paid
            : 'No qualifying paid terms yet.'}
        </p>
        <Rows
          items={[
            ['Due or waiting', r.due],
            ['Ending in 7 days', r.ending],
            ['Matched tickets', m.matched],
            ['Reviewed', m.reviewed],
            ['Confirmed uses', m.confirmed],
          ]}
        />
        <small>Paid terms exclude holds. One customer can have multiple terms.</small>
        <div className="actions">
          <a href={link(s, 'retention')} className="link">
            Retention <ArrowUpRight />
          </a>
          <a href={link(s, 'renewals')} className="link">
            Renewals <ArrowUpRight />
          </a>
        </div>
      </section>
      <section className="ex-card" id="royalties">
        <h2>Royalty ledger</h2>
        <p>
          {dollars(m.contributor)} for contributors · {dollars(m.owner)} for the owner
        </p>
        <Rows
          items={[
            ['Ready', dollars(m.remaining)],
            ['On hold', dollars(m.heldAmount)],
            ['Distributed', dollars(m.distributed)],
            ['Under recovery review', dollars(m.flagged)],
          ]}
        />
        <small>Recovery review is part of distributed royalties. Held credits stay separate.</small>
        <a className="link" href={link(s, 'revenue') + '&tab=reports'}>
          Financial report <ArrowUpRight />
        </a>
      </section>
    </div>
  )
}
function Rows({ items }: { items: [string, string | number][] }) {
  return (
    <dl>
      {items.map(([name, value]) => (
        <div className="ex-line" key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
