import {
  ShieldCheck,
  Mail,
  UserRound,
  Activity,
  CheckCircle2,
  AlertCircle,
  CreditCard,
} from 'lucide-react'
import { useState } from 'react'
import type { BetaAction, BetaTeam } from '@/domain/beta'
import type { BetaSnapshot } from '@/domain/beta-store'
import { date, Ask } from '../shared'
type Props = { team: BetaTeam; state: BetaSnapshot; save: (cmd: BetaAction) => void }
type Row = NonNullable<BetaTeam['rollout']>['seats'][number]
function stamp(at: number) {
  return date(at) + ' · ' + new Date(at).toISOString().slice(11, 16) + ' UTC'
}
function Contact({ team, state, save, m }: { m: Row } & Props) {
  const demo = state.mode === 'sample'
  const released = m.state === 'Released'
  const member = m.id
  const [compose, setCompose] = useState(false)
  const retry = !!m.attempts
  const role = m.role === 'reader' ? 'Reader' : 'Reviewer'
  const portal = '/beta?mode=sample&org=' + team.id + '&as=' + member
  return (
    <section className="bt-card ro-seat">
      <div className="line">
        <div className="bt-kicker">
          <UserRound size={17} />
          {role}
          {m.payer ? ' · Assigned buyer' : ''}
        </div>
        <span className="ro-tag" data-active={released || m.state === 'Joined'}>
          {m.state}
        </span>
      </div>
      <h3>{m.email}</h3>
      {m.state !== 'Joined' && (
        <small>
          Invitation {m.state === 'Expired' ? 'expired' : 'expires'} {stamp(m.expires)}
        </small>
      )}
      {m.delivery && (
        <div className="bt-item">
          {m.attention ? <AlertCircle /> : <Mail />}
          <div>
            <b>
              {demo ? 'Simulated email' : 'Email'} · {m.delivery}
            </b>
            <small>
              {m.attempts} {m.attempts === 1 ? 'attempt' : 'attempts'} · {stamp(m.checked!)}
            </small>
            {m.failedCheck && <small>Last check failed. The last confirmed status is shown.</small>}
            {m.delivery === 'Accepted' && (
              <small>The provider accepted the message. Check again for delivery.</small>
            )}
            {m.delivery === 'Unconfirmed' && (
              <small>
                {m.attempts >= 3
                  ? 'Check the provider before replacing this invitation.'
                  : demo
                    ? 'Retry this invitation to rehearse recovery.'
                    : 'Check the provider first. Refresh after one minute for a retry within 23 hours of the first attempt.'}
              </small>
            )}
          </div>
        </div>
      )}
      {!team.paused && (
        <div className="actions ro-actions">
          {m.state === 'Held' && (
            <button
              className="btn"
              onClick={() => save({ type: 'release', member, confirm: true })}
            >
              Release {m.role} invitation
            </button>
          )}
          {m.send && demo && (
            <button
              className="btn"
              onClick={() => save({ type: 'sendInvite', member, confirm: true })}
            >
              {retry ? 'Retry' : 'Simulate'} {m.role} email
            </button>
          )}
          {m.send && demo && !retry && (
            <button
              className="link"
              onClick={() => save({ type: 'simulateFailure', member, confirm: true })}
            >
              Simulate {m.role} failure
            </button>
          )}
          {m.send && !demo && !compose && (
            <button className="btn" onClick={() => setCompose(true)}>
              Review {m.role} email
            </button>
          )}
          {m.refresh && (
            <button className="link" onClick={() => save({ type: 'checkDelivery', member })}>
              {demo ? 'Simulate' : 'Check'} {m.role} delivery
            </button>
          )}
          {m.assignable && (
            <Ask
              label="Assign test checkout"
              button="Confirm buyer"
              run={() => save({ type: 'assignPayer', member, confirm: true })}
            />
          )}
          {demo && (released || m.state === 'Joined') && (
            <a className="link" href={portal}>
              View as {m.role}
            </a>
          )}
          {released && (
            <Ask
              label={'Hold ' + m.role + ' invitation'}
              button="Confirm hold"
              run={() => save({ type: 'hold', member, confirm: true })}
            />
          )}
        </div>
      )}
      {released && !demo && !m.available && (
        <small>Sending is disabled for this recipient. Site access and release are separate.</small>
      )}
      {compose && m.send && !demo && (
        <div className="bt-next">
          <b>Your private Webume invitation</b>
          <p>
            Send one {m.role} invitation to {m.email}. It includes the sign-in link and expiration
            date. No case details or payment data are included.
          </p>
          <div className="actions">
            <button
              className="btn"
              onClick={() => save({ type: 'sendInvite', member, confirm: true })}
            >
              {retry ? 'Retry' : 'Send'} invitation email
            </button>
            <button className="link" onClick={() => setCompose(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
export function Rollout(props: Props) {
  const { team: t, state, save } = props
  const [copied, set] = useState('')
  const r = t.rollout
  if (!r) return null
  const demo = state.mode === 'sample'
  const base = '?mode=' + state.mode + '&org=' + t.id
  const count = (name: string) => r.seats.filter((x) => x.state === name).length
  const issues = r.seats.filter((x) => x.attention).length
  const probes = [
    ['Merchant account', r.account],
    ['Pilot · $500 once', r.pilot],
    ['Team · $900 monthly', r.team],
  ] as const
  const needs = r.stale || probes.some(([, ok]) => ok === false)
  const url = location.origin + '/welcome?org=' + encodeURIComponent(t.id)
  return (
    <div className="bt-work">
      <section className="bt-hero">
        <div>
          <div className="bt-kicker">
            <ShieldCheck size={18} />
            {t.paused ? 'Paused' : t.scope}
          </div>
          <h2>{t.name}</h2>
        </div>
        <div className="ro-metrics">
          {[
            ['Held', count('Held')],
            ['Released', count('Released')],
            ['Joined', count('Joined')],
            ['Alerts', issues + Number(needs)],
          ].map(([label, n]) => (
            <div key={label}>
              <b>{n}</b>
              <small>{label}</small>
            </div>
          ))}
        </div>
      </section>
      <div className="bt-columns">
        <div className="bt-stack">
          <div className="ro-section">
            <h2>Invitations</h2>
            <small>
              {t.paused
                ? 'Resume this team in Organizations to continue.'
                : count('Held')
                  ? 'Release a seat to make it visible in Webume. Email is optional.'
                  : count('Released')
                    ? 'A released seat stays pending until the named account accepts.'
                    : 'Review membership in Private beta.'}
            </small>
          </div>
          {r.seats.map((m) => (
            <Contact {...props} key={m.id} m={m} />
          ))}
          <section className="bt-card">
            <div className="bt-kicker">
              <ShieldCheck size={17} />
              Customer sign-in
            </div>
            {demo ? (
              <p>
                Use each released role to try the invitation. After both accept, continue to case
                approval in Private beta.
              </p>
            ) : (
              <>
                <p>
                  Only named accounts with site permission can open a released invitation. Holding a
                  seat blocks acceptance even if the link was copied.
                </p>
                <input
                  aria-label="Customer sign-in link"
                  readOnly
                  value={url}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button
                  className="link"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url)
                      set('Link copied')
                    } catch {
                      set('Select the link above to copy')
                    }
                  }}
                >
                  {copied || 'Copy sign-in link'}
                </button>
              </>
            )}
            <div className="actions">
              <a
                className="link"
                href={
                  state.mode === 'sample' && !t.commercial
                    ? '/commerce?mode=sample'
                    : '/commerce' + base
                }
              >
                Open payments
              </a>
              <a className="btn" href={'/beta' + base}>
                Open Private beta
              </a>
              <a className="link" href={'/partners' + base + '&tab=members'}>
                Manage members
              </a>
            </div>
          </section>
        </div>
        <div className="bt-stack">
          <section className="bt-card">
            <div className="line">
              <h2>Service checks</h2>
              <Activity className="gold" />
            </div>
            <div className="bt-item">
              <Mail />
              <div>
                <b>Invitation email</b>
                <small>
                  {demo ? 'Simulated' : r.mail ? 'Configured for approved recipients' : 'Disabled'}
                </small>
              </div>
            </div>
            {!t.commercial && (
              <div className="bt-item">
                <CreditCard />
                <div>
                  <b>Reader test checkout</b>
                  <small>
                    {demo
                      ? 'Sample payments only'
                      : r.sandbox
                        ? 'Stripe test connection configured'
                        : 'Stripe test settings missing'}
                  </small>
                </div>
              </div>
            )}
            <div className="bt-item">
              <ShieldCheck />
              <div>
                <b>{demo ? 'Payment rehearsal' : 'Live account and prices'}</b>
                <small>
                  {demo
                    ? 'Fictional checks only.'
                    : r.catalog
                      ? 'Read-only access configured.'
                      : 'Read-only settings missing.'}{' '}
                  These checks cannot collect payments.
                </small>
              </div>
            </div>
            <div className="bt-next">
              {probes.map(([label, ok]) => (
                <div className="ro-probe" key={label}>
                  <span>{label}</span>
                  <b data-pass={ok}>
                    {r.stale
                      ? 'Stale'
                      : ok == null
                        ? 'Unchecked'
                        : ok
                          ? demo
                            ? 'Simulated'
                            : 'Verified'
                          : 'Review'}
                  </b>
                </div>
              ))}
              {r.checked && <small>Last check · {stamp(r.checked)}</small>}
              {r.catalog && !t.paused && (
                <button className="btn ghost" onClick={() => save({ type: 'checkPrices' })}>
                  {demo ? 'Simulate payment checks' : 'Verify live settings'}
                </button>
              )}
            </div>
            <small>
              Refresh after a change. Checks expire after 24 hours and never unlock matching.
            </small>
            <div className="actions">
              <a className="link" href={'/launch' + base}>
                Launch checks
              </a>
              <a className="link" href={'/revenue' + base}>
                Revenue
              </a>
            </div>
          </section>
          <section className="bt-card">
            <div className="line">
              <h2>Recent activity</h2>
              <CheckCircle2 className="gold" />
            </div>
            {r.activity.map((x, i) => (
              <div className="bt-item" key={i}>
                <div>
                  {x.detail}
                  <small>{stamp(x.at)}</small>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}
