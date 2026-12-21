'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, RefreshCw, Users, BriefcaseBusiness, Feather, Building2 } from 'lucide-react'
import type { AccessRequest, Action } from '@/domain/access'
import type { AccessSnapshot } from '@/domain/access-store'
import { Admin } from './owner'
import { Participant } from './participant'

type Path = Omit<AccessRequest, 'cmd' | 'version'>
export type Submit = (cmd: Action) => void
const notices: Record<Action['type'], string> = {
  contribute: 'Your case is saved for independent review. It is not licensed yet.',
  retire: 'Contribution retired. Access has ended. Previous credits remain on record.',
  showcase:
    'Sample ready. Sam earned one $25 test royalty. Select Contributor to see the statement.',
  reserve: 'Named link created. It works once for the selected account and role.',
  cancelSeat: 'Named link cancelled.',
  open: 'Registration is open for seven days.',
  close: 'Registration closed. Existing requests are saved.',
  apply: 'Request sent to the organization owner for review.',
  decide: 'Decision saved. The applicant can see your note.',
  activate: 'Reader access activated.',
  revoke: 'Access revoked.',
  withdraw: 'Request withdrawn. Any reader access has ended.',
  pitch: 'Your outline is ready for the owner to review.',
  review: 'Feedback saved for the contributor.',
  probe: 'Connection check passed.',
  connect: 'Stripe test account created. Continue to hosted onboarding.',
  verify: 'Checks updated. Review the results below.',
  link: 'Opening Stripe…',
}
function fromUrl(): Path {
  const url = new URL(location.href),
    q = url.searchParams
  const sample = q.get('mode') === 'sample',
    as = q.get('as')
  if (sample)
    return {
      mode: 'sample',
      as: as === 'customer' || as === 'contributor' ? as : undefined,
      orgId: q.get('org') || undefined,
    }
  return {
    mode: 'personal',
    code: new URLSearchParams(url.hash.slice(1)).get('join') || undefined,
    entry: q.get('entry') || undefined,
    orgId: q.get('org') || undefined,
  }
}
export default function Desk() {
  const [path, route] = useState<Path>({ mode: 'personal' })
  const [snap, save] = useState<AccessSnapshot>()
  const [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [note, say] = useState('')
  const working = useRef(false)
  const load = useCallback(async (where: Path, cmd?: Action, version?: number) => {
    if (working.current) return
    working.current = true
    wait(true)
    warn('')
    say('')
    try {
      const input = { ...where, cmd, version }
      let res = await fetch('/api/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'access' },
        body: JSON.stringify(input),
      })
      if (res.status === 401 && where.mode === 'sample' && process.env.NODE_ENV === 'development')
        res = (await import('./preview')).preview(input)
      const data = (await res.json()) as AccessSnapshot & { message?: string }
      if (!res.ok) {
        if (!cmd || [401, 403, 409].includes(res.status)) save(undefined)
        warn(data.message || 'Refresh to check the latest request.')
        return
      }
      if (data.redirect) {
        const url = new URL(data.redirect)
        if (url.origin !== 'https://connect.stripe.com') throw Error('Unexpected destination')
        window.location.assign(url.href)
        return
      }
      const v = data.view
      let next = where
      if (where.code && v?.kind === 'applicant' && v.application) {
        next = { mode: 'personal', entry: v.application.id }
        history.replaceState(null, '', '/access?entry=' + v.application.id)
      } else if (!where.code && !where.entry && v) next = { ...where, orgId: v.id }
      if (cmd?.type === 'showcase' && v)
        history.replaceState(null, '', '/access?mode=sample&org=' + v.id)
      route(next)
      save(data)
      const flow = new URL(location.href).searchParams.get('flow')
      if (cmd) {
        say(notices[cmd.type])
        window.scrollTo(0, 0)
      } else if (flow === 'return' || flow === 'refresh') {
        say(
          flow === 'return'
            ? 'Back from Stripe. Check the test account to confirm progress.'
            : 'This link expired. Continue onboarding for a new link.',
        )
        history.replaceState(null, '', '/access?entry=' + next.entry)
      }
    } catch {
      warn('Could not confirm the update. Refresh before trying again.')
    } finally {
      working.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    let cancel = false
    queueMicrotask(() => {
      if (!cancel) void load(fromUrl())
    })
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    const changed = () => location.reload()
    window.addEventListener('pageshow', restore)
    window.addEventListener('hashchange', changed)
    return () => {
      cancel = true
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('hashchange', changed)
    }
  }, [load])
  const v = snap?.view,
    demo = path.mode === 'sample',
    base = '/access?mode=' + path.mode,
    home = '/?mode=' + path.mode
  const submit: Submit = (cmd) => void load(path, cmd, snap?.version)
  return (
    <div className="partner admissions">
      <header>
        <div className="wrap top">
          <a className="brand" href={home}>
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            {v?.kind === 'admin' && (
              <a className="link" href={'/launch?mode=' + path.mode + '&org=' + v.id}>
                Launch desk
              </a>
            )}
            <a className="link" href={home}>
              Studio
            </a>
            <a className="btn ghost" href={demo ? '/access' : '/access?mode=sample'}>
              {demo ? 'Personal' : 'Try sample'}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="line p-head">
          <div>
            <div className="eyebrow">{demo ? 'Fictional pilot' : 'Private pilot'}</div>
            <h1>
              {v?.kind === 'applicant' ? (
                <>
                  Your <em>application</em>
                </>
              ) : (
                <>
                  Pilot <em>access</em>
                </>
              )}
            </h1>
          </div>
          <div className="actions">
            {v?.kind === 'admin' && (
              <select
                disabled={busy}
                aria-label="Pilot organization"
                value={v.id}
                onChange={(e) => {
                  history.replaceState(
                    null,
                    '',
                    base + '&org=' + encodeURIComponent(e.target.value),
                  )
                  void load(fromUrl())
                }}
              >
                {snap?.organizations.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
            {v?.kind === 'applicant' && !demo && (
              <a className="link" href="/access">
                My requests
              </a>
            )}
            <button
              className="link"
              aria-label="Refresh access"
              disabled={busy}
              onClick={() => void load(fromUrl())}
            >
              <RefreshCw size={19} />
            </button>
          </div>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}{' '}
            <button className="link" disabled={busy} onClick={() => void load(fromUrl())}>
              Reload
            </button>{' '}
            <a href={base}>Access home</a>
          </div>
        )}
        {busy && !snap && <p>Checking access…</p>}
        {snap && (
          <fieldset
            className="stack"
            key={[v?.id, path.as, snap.version].join('-')}
            disabled={busy}
          >
            {demo && v && (
              <section className="gate-switch" aria-label="Sample roles">
                <span>Sample view</span>
                {(
                  [
                    ['owner', 'Owner', Users],
                    ['customer', 'Customer', BriefcaseBusiness],
                    ['contributor', 'Contributor', Feather],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <a
                    key={id}
                    href={base + '&org=' + v.id + (id === 'owner' ? '' : '&as=' + id)}
                    aria-current={(path.as ?? 'owner') === id ? 'page' : undefined}
                  >
                    <Icon size={16} />
                    {label}
                  </a>
                ))}
              </section>
            )}
            {demo && v?.kind === 'admin' && v.id !== 'contribution-demo' && (
              <section className="gate-demo line">
                <div>
                  <b>From case to royalty</b>
                  <small>
                    Follow one fictional contribution through review, licensing and a $25 credit.
                  </small>
                </div>
                {snap.organizations.some((x) => x.id === 'contribution-demo') ? (
                  <a
                    className="link"
                    href="/access?mode=sample&org=contribution-demo&as=contributor"
                  >
                    View sample statement
                  </a>
                ) : (
                  <button
                    className="btn ghost"
                    onClick={() => submit({ type: 'showcase', confirm: true })}
                  >
                    Run contribution demo
                  </button>
                )}
              </section>
            )}
            {note && (
              <div className="gate-toast" role="status">
                {note}
              </div>
            )}
            {!!snap.applications.length && (
              <section className="panel pad stack">
                <h2>My requests</h2>
                {snap.applications.map((row) => (
                  <a className="line gate-return" key={row.id} href={'/access?entry=' + row.id}>
                    {row.name}
                    <ArrowUpRight size={20} />
                  </a>
                ))}
              </section>
            )}
            {!v ? (
              <section className="panel pad stack">
                <Building2 className="gold" />
                <h2>Set up a private pilot</h2>
                <p>
                  Use the link from an organization owner to apply. To run a pilot of your own,
                  create an organization first.
                </p>
                <a className="btn" href="/partners?mode=personal">
                  Open Organizations
                </a>
              </section>
            ) : v.kind === 'admin' ? (
              <Admin v={v} demo={demo} sandbox={snap.sandbox} submit={submit} />
            ) : (
              <Participant v={v} as={path.as} demo={demo} connect={snap.connect} submit={submit} />
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
