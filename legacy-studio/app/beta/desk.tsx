'use client'
import { useEffect, useCallback, useState, useRef } from 'react'
import { RefreshCw, LockKeyhole, Users, FileCheck2, CreditCard, CheckCircle2 } from 'lucide-react'
import type { Mode } from '@/domain/studio'
import { plans, type Plan } from '@/domain/billing'
import type { BetaInput, BetaAction } from '@/domain/beta'
import type { BetaSnapshot } from '@/domain/beta-store'
import { dollars } from '../shared'
import { Workspace } from './workspace'
import { Rollout } from './rollout'
type Path = Pick<BetaInput, 'mode' | 'org' | 'as'>
const href = ({ mode, org, as }: Path, rollout = false) =>
  (rollout ? '/rollout?mode=' : '/beta?mode=') +
  mode +
  (org ? '&org=' + encodeURIComponent(org) : '') +
  (as ? '&as=' + encodeURIComponent(as) : '')
const notices: Record<BetaAction['type'], string> = {
  createBeta: 'Invitations and a test invoice saved. No email was sent.',
  sampleBeta: 'Two fictional invitations are ready. Review each role to continue.',
  acceptBeta: 'Invitation accepted. Your membership is saved.',
  readNotices: 'Notices marked as read for this role.',
  removeSeat: 'Seat removed. The previous invitation can no longer be used.',
  prepareBetaLicense: 'Sample review completed. The case license is active.',
  fundBeta: 'Sample payment recorded. No funds moved.',
  setBeta: 'Access setting saved.',
  release: 'Invitation released in Webume. No email was sent.',
  hold: 'This invitation is on hold. The team link no longer opens it.',
  sendInvite: 'Delivery attempt recorded. See the seat for the latest status.',
  simulateFailure: 'Delivery unconfirmed. Try the recovery action on this seat.',
  checkDelivery: 'Delivery check complete. See the seat for the result.',
  checkPrices: 'Payment checks complete. Review the account and both prices.',
  assignPayer: 'Test checkout assigned to this reader.',
  checkoutBeta: 'Test checkout prepared. Continue below.',
  commercial: 'Payment status updated.',
  syncBeta: 'Payment checked. See Test billing for the current status.',
}
function Setup({
  rollout,
  mode,
  save,
  cancel,
}: {
  mode: Mode
  rollout: boolean
  save: (a: BetaAction) => void
  cancel?: () => void
}) {
  const sample = mode === 'sample'
  const [plan, select] = useState<Plan>('pilot')
  return (
    <div className="bt-columns">
      <section className="bt-card">
        <div className="bt-kicker">{sample ? 'Sample team' : 'Invitation only'}</div>
        <h2>
          {sample
            ? rollout
              ? 'Meridian Packaging'
              : 'Magnolia Packaging'
            : 'Prepare a private team'}
        </h2>
        <p>
          {rollout
            ? sample
              ? 'Practice releasing two held invitations. Simulate delivery, recover a failed message and verify both plan prices.'
              : 'Save a reader and reviewer on hold. You’ll release each invitation individually before the person can join.'
            : sample
              ? 'Walk through two invitations, a case review and a test payment for an Atlas 40 packaging team.'
              : 'Choose one reader and one independent reviewer. Each needs a separate account and access to this site.'}
        </p>
        <form
          className="bt-form"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new window.FormData(e.currentTarget)
            const field = (key: string) => String(data.get(key) ?? '').trim()
            save(
              sample
                ? { type: 'sampleBeta', plan, confirm: true }
                : {
                    type: 'createBeta',
                    plan,
                    name: field('name'),
                    scope: field('scope'),
                    reader: field('reader'),
                    reviewer: field('reviewer'),
                    confirm: true,
                  },
            )
          }}
        >
          {!sample && (
            <div className="bt-fields">
              <label>
                Team name
                <input
                  required
                  name="name"
                  minLength={2}
                  maxLength={90}
                  placeholder="Organization"
                />
              </label>
              <label>
                Case scope
                <input
                  required
                  name="scope"
                  minLength={2}
                  maxLength={75}
                  placeholder="Exact model or process"
                />
              </label>
              <label>
                Reader email
                <input
                  type="email"
                  name="reader"
                  required
                  maxLength={200}
                  placeholder="reader@example.org"
                />
              </label>
              <label>
                Reviewer email
                <input
                  type="email"
                  name="reviewer"
                  required
                  maxLength={200}
                  placeholder="reviewer@example.org"
                />
              </label>
            </div>
          )}
          <div role="group" aria-label="Test package" className="bt-plans">
            {(['pilot', 'team'] as const).map((key) => {
              const p = plans[key]
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={plan === key}
                  onClick={() => select(key)}
                >
                  <span>
                    {p.label}
                    {plan === key && <CheckCircle2 aria-hidden size={18} />}
                  </span>
                  <strong>{dollars(p.cents)}</strong>
                  <small>
                    {p.uses} matches · {key === 'pilot' ? '30 days' : 'monthly'}
                  </small>
                </button>
              )
            })}
          </div>
          <small>
            {sample
              ? 'Fictional records stay in Sample. This adds one team and an unpaid test invoice.'
              : 'Invitations last seven days. This saves a test invoice and two in-app invitations. No email, site access or payment is triggered.'}
          </small>
          <div className="actions">
            <button type="submit" className="btn">
              {rollout
                ? sample
                  ? 'Start rollout rehearsal'
                  : 'Save held invitations'
                : sample
                  ? 'Start beta walkthrough'
                  : 'Save beta team'}
            </button>
            {cancel && (
              <button type="button" className="link" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
      <aside className="bt-card bt-intro">
        <LockKeyhole size={28} />
        <h2>{rollout ? 'A controlled introduction' : 'Before the first match'}</h2>
        {(rollout
          ? [
              {
                icon: LockKeyhole,
                label: 'Release one seat at a time',
                hint: 'Only the named account can see a released invitation. Site permission stays separate.',
              },
              {
                icon: Users,
                label: 'Follow each invitation',
                hint: 'Check email delivery and confirm who has joined. You can hold an outstanding invitation again.',
              },
              {
                icon: CreditCard,
                label: 'Check payment settings',
                hint: 'Review the merchant account and plan prices independently of test checkout.',
              },
            ]
          : [
              {
                icon: Users,
                label: 'Confirm both seats',
                hint: 'The reader and reviewer each accept their own invitation.',
              },
              {
                icon: FileCheck2,
                label: 'Verify the case',
                hint: 'Check reviewer qualifications and license an approved case for the agreed scope.',
              },
              {
                icon: CreditCard,
                label: 'Confirm the test payment',
                hint: 'Only a current funded term with uses left can support a match.',
              },
            ]
        ).map(({ icon: Icon, label, hint }) => (
          <div className="bt-item" key={label}>
            <Icon aria-hidden size={20} />
            <div>
              <b>{label}</b>
              <small>{hint}</small>
            </div>
          </div>
        ))}
        <p>
          {rollout
            ? 'Continue in Private beta for case review and matching.'
            : 'Once the checks pass, the owner decides when to open matching.'}
        </p>
      </aside>
    </div>
  )
}
export default function BetaDesk({ rollout = false }: { rollout?: boolean } = {}) {
  const [path, route] = useState<Path>({ mode: 'personal' })
  const [snap, set] = useState<BetaSnapshot>()
  const [busy, wait] = useState(true)
  const [error, warn] = useState('')
  const [message, say] = useState('')
  const [adding, add] = useState(false)
  const lock = useRef(false)
  const load = useCallback(
    async (input: BetaInput) => {
      if (lock.current) return
      lock.current = true
      wait(true)
      say('')
      warn('')
      if (rollout) input = { ...input, rollout: true }
      const { mode, cmd, as, org } = input
      route({ mode, org, as })
      try {
        let res = await fetch('/api/beta', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'beta' },
          body: JSON.stringify(input),
        })
        if (res.status === 401 && mode === 'sample' && process.env.NODE_ENV === 'development')
          res = (await import('./preview')).preview(input)
        const result = (await res.json()) as BetaSnapshot & { message?: string }
        if (!res.ok || result.mode !== mode) {
          if (!cmd || res.status !== 400 || !['createBeta', 'sampleBeta'].includes(cmd.type))
            set(undefined)
          warn(result.message ?? 'Reload to check this team.')
          return
        }
        const current = { mode, org: result.team?.id, as }
        route(current)
        set(result)
        add(false)
        history.replaceState(null, '', href(current, rollout))
        if (cmd)
          say(
            rollout && (cmd.type === 'createBeta' || cmd.type === 'sampleBeta')
              ? 'Two invitations saved on hold. No email was sent.'
              : notices[cmd.type],
          )
      } catch {
        set(undefined)
        warn('Unable to verify this team. Reload before continuing.')
      } finally {
        wait(false)
        lock.current = false
      }
    },
    [rollout],
  )
  useEffect(() => {
    let stopped = false
    const q = new URLSearchParams(location.search)
    queueMicrotask(() => {
      if (!stopped)
        void load({
          mode: q.get('mode') === 'sample' ? 'sample' : 'personal',
          org: q.get('org') || undefined,
          as: q.get('as') || undefined,
        })
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      stopped = true
      window.removeEventListener('pageshow', restore)
    }
  }, [load])
  const { mode } = path,
    sample = mode === 'sample',
    team = snap?.team
  const save = (cmd: BetaAction) => {
    const creating = cmd.type === 'createBeta' || cmd.type === 'sampleBeta'
    void load(
      creating
        ? { mode, version: snap?.homeVersion, cmd: rollout ? { ...cmd, controlled: true } : cmd }
        : { ...path, cmd, version: snap?.version },
    )
  }
  const changeRole = (as?: string) => void load({ mode, org: team?.id, as })
  return (
    <div className="partner bt">
      <header>
        <div className="wrap top">
          <a className="brand" href={'/?mode=' + mode}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="btn ghost" href={href({ mode: sample ? 'personal' : 'sample' }, rollout)}>
              {sample ? 'Personal' : 'Try sample'}
            </a>
            <button
              className="link"
              aria-label={rollout ? 'Refresh rollout' : 'Refresh beta'}
              disabled={busy}
              onClick={() => void load(path)}
            >
              <RefreshCw />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line bt-heading">
          <div>
            <div className="eyebrow">
              {sample
                ? 'Fictional team · Test payments only'
                : team?.commercial
                  ? 'Named accounts · Commercial plan'
                  : 'Named accounts · Test payments only'}
            </div>
            <h1>
              {rollout ? (
                <>
                  Customer <em>rollout</em>
                </>
              ) : (
                <>
                  Private <em>beta</em>
                </>
              )}
            </h1>
          </div>
          <div className="actions">
            {snap && snap.list.length > 0 && (
              <select
                aria-label="Beta team"
                disabled={busy}
                value={team?.id ?? ''}
                onChange={(e) => void load({ mode, org: e.target.value })}
              >
                {snap.list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.id === team?.id ? team.role : x.role}
                  </option>
                ))}
              </select>
            )}
            {team && !sample && !adding && (
              <button
                className="btn ghost"
                disabled={busy}
                onClick={() => {
                  add(true)
                  say('')
                }}
              >
                New team
              </button>
            )}
          </div>
        </div>
        <small className="bt-scope">
          {sample
            ? 'Fictional data only. No email is sent and no money moves.'
            : 'Site permission is separate from an invitation. Commercial checkout requires owner approval. Email requires configuration and confirmation.'}
        </small>
        {error && (
          <div className="error" role="alert">
            {error}
            <div className="actions">
              <button className="link" onClick={() => void load(path)}>
                {rollout ? 'Reload rollout' : 'Reload beta'}
              </button>
              {!sample && path.org && !rollout && (
                <a className="link" href={'/welcome?org=' + encodeURIComponent(path.org)}>
                  Check sign-in
                </a>
              )}
              <a className="link" href={href({ mode }, rollout)}>
                All beta teams
              </a>
            </div>
          </div>
        )}
        <div className="bt-feedback" role="status">
          {busy ? 'Checking access…' : message}
        </div>
        {snap && (
          <fieldset disabled={busy}>
            {!team || adding ? (
              <Setup
                rollout={rollout}
                mode={mode}
                save={save}
                cancel={
                  adding
                    ? () => {
                        add(false)
                        warn('')
                      }
                    : undefined
                }
              />
            ) : rollout ? (
              <Rollout key={team.id + '-' + snap.version} team={team} state={snap} save={save} />
            ) : (
              <Workspace
                key={team.id + '-' + team.role + '-' + snap.version}
                state={snap}
                team={team}
                as={path.as}
                changeRole={changeRole}
                save={save}
              />
            )}
          </fieldset>
        )}
        <div className="bt-bottom actions">
          {(!team || team.owner) && (
            <a
              className="link"
              href={
                (rollout ? '/beta' : '/rollout') +
                '?mode=' +
                mode +
                (team?.controlled ? '&org=' + team.id : '')
              }
            >
              {rollout ? 'Private beta' : 'Customer rollout'}
            </a>
          )}
          <a className="link" href={'/?mode=' + mode}>
            Studio overview
          </a>
          {(!team || team.owner) && (
            <a className="link" href={'/executive?mode=' + mode}>
              Executive Command Center
            </a>
          )}
        </div>
      </main>
    </div>
  )
}
