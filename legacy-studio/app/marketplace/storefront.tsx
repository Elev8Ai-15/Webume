'use client'
import { useState, useRef, useEffect, useCallback, useEffectEvent } from 'react'
import { RefreshCw, Building2 } from 'lucide-react'
import type { Action } from '@/domain/partners'
import type { Snapshot } from '@/domain/partner-store'
import type { Mode } from '@/domain/studio'
import { sampleShop } from '@/domain/market-fixture'
import { Catalog, Detail, Orders, Questions } from './buyer'
import { Listings } from './owner'

type Selection = { mode: Mode; orgId?: string; as?: string }
function fromUrl(): Selection {
  const q = new URLSearchParams(location.search)
  const mode = q.get('mode') === 'sample' ? 'sample' : 'personal'
  const orgId = q.get('org') || (mode === 'sample' ? sampleShop : undefined)
  const role = q.get('as') || (orgId === sampleShop ? 'reader' : 'owner')
  return { mode, orgId, as: mode === 'sample' && role !== 'owner' ? role : undefined }
}
function link(o: Selection) {
  const q = new URLSearchParams({ mode: o.mode })
  if (o.orgId) q.set('org', o.orgId)
  if (o.mode === 'sample') q.set('as', o.as ?? 'owner')
  return '/marketplace?' + q
}
export default function Storefront() {
  const [snap, set] = useState<Snapshot>(),
    [selection, select] = useState<Selection>({ mode: 'personal' })
  const [page, show] = useState('browse'),
    [error, warn] = useState(''),
    [note, notify] = useState('')
  const [busy, wait] = useState(true),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('All')
  const serial = useRef(0),
    sending = useRef(false),
    title = useRef<HTMLHeadingElement>(null)
  const focusTop = () => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }
  const refresh = useCallback(
    async (opts: Selection, tab: string, cmd?: Action, version?: number) => {
      const n = ++serial.current
      wait(true)
      warn('')
      notify('')
      if (!cmd) {
        set(undefined)
        select(opts)
      }
      try {
        const body = { ...opts, cmd, version }
        let r = await fetch('/api/partners', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'partners' },
          body: JSON.stringify(body),
        })
        if (process.env.NODE_ENV === 'development' && opts.mode === 'sample' && r.status === 401) {
          const { preview } = await import('../partners/preview')
          r = preview(body)
        }
        const data = (await r.json()) as Snapshot & { message?: string }
        if (n !== serial.current) return
        if (!r.ok) {
          if (
            r.status !== 400 ||
            !cmd ||
            /access|unavailable|membership|current license/i.test(data.message ?? '')
          )
            set(undefined)
          warn(data.message || 'Refresh to check your latest records.')
          focusTop()
          return
        }
        const selection = { ...opts, orgId: data.view?.id }
        set(data)
        select(selection)
        if (cmd) {
          if (cmd.type === 'test' || cmd.type === 'answer' || cmd.type === 'grade')
            tab = 'questions'
          if (cmd.type === 'order' && !cmd.simulate) tab = 'access'
          if (cmd.type === 'order' && cmd.simulate)
            notify('Simulated payment recorded. Your package is active.')
          else if (cmd.type === 'grade') notify('Review complete. The buyer can read your reply.')
          else if (cmd.type === 'test')
            notify(
              data.view?.runs[0]?.hint
                ? 'One match used. Read the licensed clue below.'
                : 'No supported match. No use consumed.',
            )
          else if (cmd.type === 'answer') notify('Answer submitted for review.')
          else if (cmd.type === 'resolveOrder' && cmd.accept)
            notify('Test invoice created. Complete it in Revenue.')
          else if (cmd.type === 'order') notify('Request saved for owner review.')
          else notify('Changes saved.')
          focusTop()
        }
        show(tab)
        history.replaceState(null, '', link(selection) + '#' + tab)
      } catch {
        if (n === serial.current) {
          set(undefined)
          warn('Connection interrupted. Refresh to check what was saved.')
        }
      } finally {
        if (n === serial.current) {
          wait(false)
          sending.current = false
        }
      }
    },
    [],
  )
  const invalidate = useEffectEvent(() => {
    serial.current++
  })
  useEffect(() => {
    const sync = () => {
      sending.current = false
      setSearch('')
      setFilter('All')
      void refresh(fromUrl(), location.hash.slice(1) || 'browse')
    }
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) sync()
    }
    sync()
    window.addEventListener('popstate', sync)
    window.addEventListener('pageshow', restored)
    return () => {
      invalidate()
      window.removeEventListener('popstate', sync)
      window.removeEventListener('pageshow', restored)
    }
  }, [refresh])
  const demo = selection.mode === 'sample',
    v = snap?.view,
    owner = v?.role === 'owner',
    reviewer = v?.role === 'reviewer'
  const save = (a: Action) => {
    if (!snap || !v || busy || sending.current) return
    sending.current = true
    void refresh(selection, page, a, snap.version)
  }
  const go = (tab: string) => {
    if (busy) return
    warn('')
    notify('')
    show(tab)
    history.pushState(null, '', link(selection) + '#' + tab)
    focusTop()
  }
  const change = (opts: Selection, tab = 'browse') => {
    if (busy) return
    history.pushState(null, '', link(opts) + '#' + tab)
    setSearch('')
    setFilter('All')
    void refresh(opts, tab)
    focusTop()
  }
  const switchRole = (id: string) =>
    change(
      { ...selection, as: id === 'owner' ? undefined : id },
      id === 'owner' ? 'browse' : 'questions',
    )
  const props = { demo, save, go, switchRole }
  const item = v?.market.listings.find((i) => page === 'case/' + i.id)
  const desk = '/partners?mode=' + selection.mode + (v ? '&org=' + v.id : '')
  const tabs = owner
    ? [
        ['browse', 'Listings'],
        ['access', 'Requests'],
      ]
    : [
        ['browse', 'Explore'],
        ['questions', 'My questions'],
        ['access', 'Access'],
      ]
  const current = page.startsWith('case/') ? 'browse' : page
  return (
    <div className="partner market">
      <header>
        <div className="wrap top">
          <a href={'/?mode=' + selection.mode} className="brand">
            <span className="p-logo" aria-hidden />
            Webume
          </a>
          <div className="actions">
            <a className="link" href={'/?mode=' + selection.mode}>
              Studio
            </a>
            <a href={'/marketplace?mode=' + (demo ? 'personal' : 'sample')} className="btn ghost">
              {demo ? 'Personal' : 'Try sample'}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap p-main" aria-busy={busy}>
        <div className="m-intro">
          <div>
            <div className="m-kicker">
              {demo
                ? 'Sample organization · Simulated payments'
                : 'Private organization · Test mode'}
            </div>
            <h1 tabIndex={-1} ref={title}>
              Expertise <em>marketplace</em>
            </h1>
            <p>
              {owner
                ? 'Choose what your organization can discover.'
                : reviewer
                  ? 'Check each assessment against the closed record.'
                  : 'Find a reviewed case and compare it with a past incident.'}
            </p>
          </div>
          {snap && v && (
            <div className="m-switch">
              <div className="actions">
                <Building2 size={19} />
                {snap.list.length > 1 ? (
                  <select
                    disabled={busy}
                    aria-label="Marketplace organization"
                    value={v.id}
                    onChange={(e) =>
                      change({
                        mode: selection.mode,
                        orgId: e.target.value,
                        as: demo && e.target.value === sampleShop ? 'reader' : undefined,
                      })
                    }
                  >
                    {snap.list.map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <b>{v.name}</b>
                )}
                <button
                  disabled={busy}
                  className="m-refresh"
                  aria-label="Refresh marketplace"
                  onClick={() => refresh(selection, page)}
                >
                  <RefreshCw size={18} />
                </button>
              </div>
              <small>
                {owner ? 'Owner' : reviewer ? 'Reviewer' : 'Buyer'}{' '}
                {v.usage &&
                  ' · ' +
                    v.usage.state +
                    ' · ' +
                    v.usage.remaining +
                    ' of ' +
                    v.usage.uses +
                    ' matches left'}
              </small>
            </div>
          )}
        </div>
        {busy && !snap && <p role="status">Checking your access…</p>}
        {error && (
          <div className="notice line" role="alert">
            {error}
            <button className="link" onClick={() => refresh(selection, page)}>
              Refresh
            </button>
          </div>
        )}
        {!snap && !busy && (
          <a className="link" href={link({ mode: selection.mode })}>
            Open default marketplace
          </a>
        )}
        {snap && (!v || v.pending || v.paused) && (
          <div className="panel pad stack">
            <h2>
              {!v
                ? 'Join an organization'
                : v.pending
                  ? 'Invitation pending'
                  : 'Organization paused'}
            </h2>
            <p>
              {!v
                ? 'Accept a reader invitation to browse private cases, or create an organization to offer expertise.'
                : v.pending
                  ? 'Accept your invitation in Organizations before continuing.'
                  : 'An owner must restore access before you can continue.'}
            </p>
            <div className="actions">
              <a className="btn" href={desk}>
                Open organizations
              </a>
              {!demo && (
                <a className="link" href="/marketplace?mode=sample">
                  Explore fictional cases
                </a>
              )}
            </div>
          </div>
        )}
        {v && !v.paused && !v.pending && (
          <fieldset className="m-work" disabled={busy} key={v.id + v.role}>
            <div className="m-nav">
              {!reviewer && (
                <div className="p-tabs" role="group" aria-label="Marketplace sections">
                  {tabs.map(([key, label]) => (
                    <button key={key} aria-pressed={current === key} onClick={() => go(key)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {demo && (
                <button
                  className="link"
                  onClick={() =>
                    reviewer
                      ? switchRole('reader')
                      : owner
                        ? change({
                            ...selection,
                            as: snap?.actors.find((a) => a.role === 'reader')?.id,
                          })
                        : switchRole('owner')
                  }
                  disabled={owner && !snap?.actors.some((a) => a.role === 'reader')}
                >
                  {reviewer ? 'Return to buyer' : owner ? 'View as buyer' : 'View as owner'}
                </button>
              )}
              {!demo && (
                <a className="link" href={desk}>
                  Organizations
                </a>
              )}
            </div>
            {(owner || v.report) && (
              <a
                className="link"
                href={
                  desk +
                  '&tab=reports' +
                  (demo && selection.as ? '&as=' + encodeURIComponent(selection.as) : '')
                }
              >
                {owner ? 'Pilot reports' : 'View your pilot report'}
              </a>
            )}
            {note && (
              <div className="m-notice" role="status">
                {note}
              </div>
            )}
            {reviewer || (page === 'questions' && !owner) ? (
              <Questions view={v} {...props} />
            ) : page === 'access' ? (
              <Orders view={v} {...props} />
            ) : owner ? (
              <Listings view={v} {...props} />
            ) : page.startsWith('case/') ? (
              <>
                <button className="link" onClick={() => go('browse')}>
                  All cases
                </button>
                {item ? (
                  <Detail key={item.id} view={v} {...props} item={item} />
                ) : (
                  <p>This listing is no longer available for new questions.</p>
                )}
              </>
            ) : (
              <Catalog
                view={v}
                go={go}
                search={search}
                setSearch={setSearch}
                filter={filter}
                setFilter={setFilter}
              />
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
