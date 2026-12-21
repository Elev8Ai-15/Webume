'use client'
import { useState } from 'react'
import { KeyRound, Copy } from 'lucide-react'
import type { AccessView } from '@/domain/access'
import type { Submit } from './desk'
import { Ask } from '../shared'
type Seat = Extract<AccessView, { kind: 'admin' }>['seats'][number]
function SeatRow({
  seat,
  demo,
  paused,
  submit,
}: {
  seat: Seat
  demo: boolean
  paused: boolean
  submit: Submit
}) {
  const [label, copy] = useState('Copy named link')
  const link = demo ? '' : location.origin + '/access#join=' + seat.code
  return (
    <article className="gate-inset stack">
      <div className="line">
        <b>{seat.email}</b>
        <span className="gate-tag">{seat.role}</span>
      </div>
      <small>Expires {new Date(seat.expires).toLocaleString()}</small>
      {!paused && !demo && (
        <div className="actions gate-link">
          <input
            aria-label={'Link for ' + seat.email}
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="btn ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                copy('Copied')
              } catch {
                copy('Select and copy manually')
              }
            }}
          >
            <Copy size={16} />
            {label}
          </button>
        </div>
      )}
      <Ask
        label="Cancel named link"
        button="Confirm cancellation"
        run={() => submit({ type: 'cancelSeat', id: seat.code, confirm: true })}
      />
    </article>
  )
}
export function NamedSeats({
  seats,
  paused,
  demo,
  submit,
}: {
  seats: Seat[]
  paused: boolean
  demo: boolean
  submit: Submit
}) {
  const [role, choose] = useState<Seat['role']>('customer')
  return (
    <details open={seats.length > 0} className="panel pad named-seats">
      <summary>
        <KeyRound size={19} />
        Named registration links <span>{seats.length} pending</span>
      </summary>
      <div className="stack">
        <p>
          Reserve a seven-day link for one signed-in email and one role. Each link expires on use.
          You still approve the application. General registration stays closed while links are
          pending.
        </p>
        {!paused && (
          <form
            className="seat-form"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new window.FormData(e.currentTarget)
              submit({ type: 'reserve', role, email: String(f.get('email')), confirm: true })
            }}
          >
            <label>
              Reserved role
              <select
                value={role}
                onChange={(e) => choose(e.target.value === 'customer' ? 'customer' : 'contributor')}
              >
                <option value="customer">Customer</option>
                <option value="contributor">Contributor</option>
              </select>
            </label>
            <label>
              Sign-in email
              {demo ? (
                <input readOnly name="email" value={role + '@example.org'} />
              ) : (
                <input
                  name="email"
                  type="email"
                  autoComplete="off"
                  required
                  maxLength={200}
                  placeholder="person@example.org"
                />
              )}
            </label>
            <button className="btn">Create named link</button>
          </form>
        )}
        <small>
          {demo
            ? 'Use the matching sample role above to try a link. All accounts here are fictional.'
            : 'Copy the link only for a person with site access. No email is sent. Creating a link does not grant site access.'}
        </small>
        {seats.map((seat) => (
          <SeatRow key={seat.code} {...{ seat, demo, paused, submit }} />
        ))}
      </div>
    </details>
  )
}
