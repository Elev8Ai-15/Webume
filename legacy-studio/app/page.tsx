'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  Eye,
  ChevronDown,
  BookOpen,
  ShieldCheck,
  Coins,
  Menu,
  AudioLines,
  ChartNoAxesCombined,
  Building2,
  Feather,
  Download,
  Search,
  CircleHelp,
  Check,
  LockKeyhole,
  BriefcaseBusiness,
  BookOpenCheck,
  Store,
  ListChecks,
  CalendarClock,
  Repeat2,
  PanelsTopLeft,
  LayoutDashboard,
  KeyRound,
  Send,
  CreditCard,
  Users,
} from 'lucide-react'
import {
  empty,
  sample,
  transition,
  type Case,
  type Studio,
  type Ticket,
  type Command,
  type Mode,
} from '@/domain/studio'
import {
  currency,
  total,
  download,
  Modal,
  Outcome,
  Facts,
  Decision,
  Ask,
  type Popup,
  type Tools,
  type Save,
} from './shared'
import { Career, EditProfile, EditJob, Importer } from './career'
import { EmployerView } from './employer'
import { storyUrl } from '@/domain/stories'
import { Interview, Detail, Vault, post } from './cases'
import { Activity, Desk, Invite, Match, Result, Royalties } from './desk'
const tabs = ['Overview', 'My Webume', 'Knowledge vault', 'Review desk', 'Royalties']
const pages = ['overview', 'career', 'vault', 'desk', 'royalties']
const titles = {
  profile: 'Edit your profile',
  addJob: 'Career chapter',
  import: 'Import from Webume',
  interview: 'Capture a case',
  detail: 'Case record',
  match: 'Test a match',
  result: 'Ticket review',
  settings: 'Your workspace',
  activity: 'Recent activity',
  guide: 'Start here',
  invite: 'Assign review',
  print: 'Employer view',
}
type Snapshot = { data: Studio; version: number; coach?: boolean }
function reviewerHash() {
  return location.hash.slice(1).startsWith('review=') ? location.hash.slice(8) : ''
}
function selected() {
  return Math.max(0, pages.indexOf(location.hash.slice(1)))
}
function initials(name: string) {
  return (name.trim() || 'My Webume')
    .split(/\s+/)
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
export default function Home() {
  const [tab, setTab] = useState(0),
    [menu, setMenu] = useState(false),
    [pop, setPop] = useState<Popup | null>(null)
  const [mode, setMode] = useState<Mode>('sample'),
    [snap, setSnap] = useState<Snapshot>({ data: sample(), version: 0 }),
    [local, setLocal] = useState(false)
  const [active, working] = useState(false),
    [ready, loaded] = useState(false),
    [error, warn] = useState(''),
    [message, notify] = useState('')
  const latest = useRef(0),
    busy = useRef(false),
    [token, setToken] = useState('')
  function open(value: Popup | null) {
    setPop(value)
    setMenu(false)
    warn('')
  }
  function go(n: number) {
    if (busy.current) return
    if (location.hash !== '#' + pages[n]) history.pushState(null, '', '#' + pages[n])
    setTab(n)
    open(null)
    window.scrollTo(0, 0)
  }
  async function init(m: Mode) {
    const request = ++latest.current
    loaded(false)
    warn('')
    setMode(m)
    setPop(null)
    setLocal(false)
    setSnap({ data: m === 'sample' ? sample() : empty(), version: 0 })
    try {
      const res = await fetch('/api/studio?mode=' + m, { cache: 'no-store' })
      if (request !== latest.current) return
      if (res.status === 401 && process.env.NODE_ENV === 'development') {
        const data = m === 'sample' ? sample() : empty()
        setLocal(true)
        setSnap(
          JSON.parse(sessionStorage.getItem('preview-' + m) || 'null') || { data, version: 0 },
        )
      } else {
        if (!res.ok) throw new Error()
        const result = (await res.json()) as Snapshot
        if (request !== latest.current) return
        setSnap(result)
      }
      loaded(true)
    } catch {
      if (request !== latest.current) return
      warn('Your workspace could not load. Refresh to reconnect.')
    }
  }
  useEffect(() => {
    const sync = () => {
      setTab(selected())
      setToken(reviewerHash())
      if (!reviewerHash() && !latest.current) {
        const url = new URL(location.href)
        const explicit = url.searchParams.get('mode')
        let preferred: Mode = 'sample'
        try {
          if (localStorage.getItem('webume-mode') === 'personal') preferred = 'personal'
        } catch {}
        if (explicit === 'personal' || explicit === 'sample') {
          preferred = explicit
          try {
            localStorage.setItem('webume-mode', explicit)
          } catch {}
          url.searchParams.delete('mode')
          history.replaceState(null, '', url)
        }
        init(preferred)
      }
      setPop(null)
      setMenu(false)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(''), 3000)
      return () => clearTimeout(t)
    }
  }, [message])
  const save: Save = async (cmd, msg, keep = false) => {
    if (!ready || busy.current) return
    busy.current = true
    working(true)
    warn('')
    try {
      let r: Snapshot & { token?: string }
      if (local) {
        if (cmd.type === 'invite') throw new Error('Review links require a hosted account.')
        r = { data: transition(snap.data, cmd, { mode }), version: snap.version + 1 }
        sessionStorage.setItem('preview-' + mode, JSON.stringify(r))
      } else r = await post({ mode, version: snap.version, cmd })
      setSnap({ ...r, coach: snap.coach })
      if (!keep) setPop(null)
      notify(msg)
      return r
    } catch (e) {
      warn((e as Error).message || 'Could not save. Try again.')
    } finally {
      busy.current = false
      working(false)
    }
  }
  useEffect(() => {
    if (!ready || token || !location.hash.startsWith('#case=')) return
    const route = location.hash
    let active = true
    queueMicrotask(() => {
      if (!active || location.hash !== route) return
      const caseId = route.slice(6)
      const found = snap.data.cases.find((item) => item.id === caseId)
      history.replaceState(null, '', '#vault')
      setTab(2)
      if (found) open({ kind: 'detail', id: found.id })
      else warn('This case is no longer available in this workspace.')
    })
    return () => {
      active = false
    }
  }, [ready, token, snap])
  if (token) return <Assigned key={token} token={token} />
  const db = snap.data,
    u: Tools = { mode, db, save, open, active, ai: !!snap.coach },
    name = db.profile.name
  const c = db.cases.find((c) => c.id === pop?.id),
    t = db.tickets.find((t) => t.id === pop?.id)
  const sampleMode = mode === 'sample'
  function switchMode() {
    if (busy.current || !ready) return
    const m = sampleMode ? 'personal' : 'sample'
    try {
      localStorage.setItem('webume-mode', m)
    } catch {
      /* Storage can be disabled. URL links carry the mode. */
    }
    go(0)
    init(m)
  }
  const nav = (
    <>
      {tabs.map((a, i) => (
        <button key={a} aria-current={tab === i ? 'page' : undefined} onClick={() => go(i)}>
          {a}
        </button>
      ))}
    </>
  )
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="brand" aria-label="Webume home" onClick={() => go(0)}>
            <span className="webume-logo" aria-hidden />
            Webume
          </button>
          <nav className={menu ? 'visible' : ''}>{nav}</nav>
          <div className="tools">
            <a
              className="interview-nav"
              href={ready ? '/interview?mode=' + mode : undefined}
              aria-label="Voice interview"
            >
              <AudioLines size={19} />
              <span>Interview</span>
            </a>
            <button className="mode" onClick={() => open({ kind: 'settings' })}>
              {sampleMode ? 'Sample' : 'Private'}
            </button>
            <button
              className="iconbtn help"
              aria-label="Getting started"
              onClick={() => open({ kind: 'guide' })}
            >
              <CircleHelp size={21} />
            </button>
            <button
              className="account"
              aria-label="Workspace settings"
              onClick={() => open({ kind: 'settings' })}
            >
              <span>{initials(name)}</span>
              <ChevronDown size={15} />
            </button>
            <button
              className="mobile iconbtn"
              aria-label="Navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {!pop && error && (
        <div className="error" role="alert">
          {error}{' '}
          <button className="link" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      )}
      <main aria-busy={!ready || active} inert={!ready}>
        {tab === 0 ? (
          <>
            <section className="hero">
              <div className="wrap">
                <div className="eyebrow">Legacy Intelligence</div>
                <h1>
                  {name ? 'Welcome back, ' : 'Welcome to '}
                  <em>{name ? name.split(' ')[0] : 'Webume'}.</em>
                </h1>
                <p>
                  {sampleMode
                    ? 'Explore how your experience can help others.'
                    : 'Capture the lessons behind your career.'}
                </p>
                <div className="actions">
                  <button
                    className="btn"
                    onClick={() => open({ kind: db.chapters.length ? 'interview' : 'addJob' })}
                  >
                    <Plus />
                    {db.chapters.length ? 'Capture a case' : 'Add a chapter'}
                  </button>
                  <button className="btn ghost" onClick={() => go(1)}>
                    <Eye />
                    View Webume
                  </button>
                </div>
              </div>
            </section>
            <div className="wrap dash">
              <div className="stats panel">
                {[
                  {
                    title: 'Career chapters',
                    num: db.chapters.length,
                    icon: BriefcaseBusiness,
                  },
                  {
                    title: 'Knowledge cases',
                    num: db.cases.filter((c) => c.status !== 'Withdrawn').length,
                    icon: BookOpen,
                  },
                  { title: 'Confirmed uses', num: db.credits.length, icon: ShieldCheck },
                  { title: 'Simulated royalties', num: currency(total(db)), icon: Coins },
                ].map((v, i) => (
                  <button key={i} onClick={() => go(i + 1)}>
                    <span className="metric">
                      <v.icon />
                    </span>
                    <span>
                      <small>{v.title}</small>
                      <strong>{v.num}</strong>
                    </span>
                  </button>
                ))}
              </div>
              <div className="studio-hubs">
                <a href={storyUrl(mode)} className="story-banner">
                  <Feather aria-hidden="true" size={22} />
                  <span>
                    <b>Career stories</b>
                    <small>
                      {db.stories?.length
                        ? db.stories.length +
                          ' saved · ' +
                          db.stories.filter((s) => s.included).length +
                          ' in employer view'
                        : 'Turn an interview into an example of your work.'}
                    </small>
                  </span>
                  <span>
                    Open stories <ChevronDown size={17} />
                  </span>
                </a>
                <a href={'/employer?mode=' + mode} className="story-banner">
                  <BriefcaseBusiness size={22} aria-hidden="true" />
                  <span>
                    <b>Employer profile</b>
                    <small>Explore your timeline and choose what to share.</small>
                  </span>
                </a>
                <a href={'/executive?mode=' + mode} className="story-banner">
                  <LayoutDashboard aria-hidden="true" size={22} />
                  <span>
                    <b>Executive Command Center</b>
                    <small>Review test revenue, customers, royalties and open work.</small>
                  </span>
                  <span>View business</span>
                </a>
                <a href={'/discover?mode=' + mode} className="story-banner">
                  <BookOpenCheck aria-hidden="true" size={22} />
                  <span>
                    <b>Webume for teams</b>
                    <small>Try a case, compare plans and request a review.</small>
                  </span>
                  <span>Try the demo</span>
                </a>
                <a href={'/commerce?mode=' + mode} className="story-banner">
                  <CreditCard aria-hidden="true" size={22} />
                  <span>
                    <b>Payments</b>
                    <small>Review checkout, billing status and refunds.</small>
                  </span>
                  <span>Open payments</span>
                </a>
                <a href={'/rollout?mode=' + mode} className="story-banner">
                  <Send aria-hidden="true" size={22} />
                  <span>
                    <b>Customer rollout</b>
                    <small>Release invitations, track delivery and verify payment settings.</small>
                  </span>
                  <span>Open rollout</span>
                </a>
                <a href={'/beta?mode=' + mode} className="story-banner">
                  <KeyRound aria-hidden="true" size={22} />
                  <span>
                    <b>Private beta</b>
                    <small>Accept a role, prepare a team and check access.</small>
                  </span>
                  <span>Open beta</span>
                </a>
                <a href={'/partners?mode=' + mode} className="story-banner">
                  <Building2 aria-hidden="true" size={22} />
                  <span>
                    <b>Organizations</b>
                    <small>Manage reviewers, licenses and past tickets.</small>
                  </span>
                  <span>Open desk</span>
                </a>
                <a href={'/marketplace?mode=' + mode} className="story-banner">
                  <Store size={22} aria-hidden="true" />
                  <span>
                    <b>Marketplace</b>
                    <small>Find reviewed expertise for a past incident.</small>
                  </span>
                  <span>Browse cases</span>
                </a>
                <a href={'/plans?mode=' + mode} className="story-banner">
                  <PanelsTopLeft size={22} aria-hidden="true" />
                  <span>
                    <b>{mode === 'sample' ? 'Customer plans' : 'Sales desk'}</b>
                    <small>
                      {mode === 'sample'
                        ? 'Compare plans and rehearse a test order.'
                        : 'Review requests, private links and conversion.'}
                    </small>
                  </span>
                  <span>View plans</span>
                </a>
                <a href={'/activate?mode=' + mode} className="story-banner">
                  <ListChecks aria-hidden="true" size={22} />
                  <span>
                    <b>First match guide</b>
                    <small>
                      {mode === 'sample'
                        ? 'Rehearse a retail discrepancy from review to results.'
                        : 'Guide approved teams through their first comparison.'}
                    </small>
                  </span>
                  <span>Open guide</span>
                </a>
                <a href={'/revenue?mode=' + mode} className="story-banner">
                  <ChartNoAxesCombined size={22} aria-hidden="true" />
                  <span>
                    <b>Revenue</b>
                    <small>Packages, payments and royalties.</small>
                  </span>
                  <span>Open revenue</span>
                </a>
                <a href={'/retention?mode=' + mode} className="story-banner">
                  <CalendarClock aria-hidden="true" size={22} />
                  <span>
                    <b>Customer retention</b>
                    <small>Track usage, term dates and reader follow-ups.</small>
                  </span>
                  <span>Open retention</span>
                </a>
                <a href={'/renewals?mode=' + mode} className="story-banner">
                  <Repeat2 aria-hidden="true" size={22} />
                  <span>
                    <b>Renewals</b>
                    <small>Propose a new term and track customer approval and payment.</small>
                  </span>
                  <span>Open renewals</span>
                </a>
                <a href={'/launch?mode=' + mode} className="story-banner">
                  <ListChecks aria-hidden="true" size={22} />
                  <span>
                    <b>Launch desk</b>
                    <small>Check pilot readiness and reconcile test payments.</small>
                  </span>
                  <span>Review pilot</span>
                </a>
                <a href={'/access?mode=' + mode} className="story-banner">
                  <Users aria-hidden="true" size={22} />
                  <span>
                    <b>Pilot access</b>
                    <small>Register customers, review contributors and manage access.</small>
                  </span>
                  <span>Open access desk</span>
                </a>
              </div>
              <div className="split overview">
                <section className="panel">
                  <div className="bar">
                    <h2>Knowledge vault</h2>
                    <button className="link" onClick={() => go(2)}>
                      View all
                    </button>
                  </div>
                  <Vault u={u} short />
                </section>
                <aside className="panel">
                  <div className="bar">
                    <h2>Recent activity</h2>
                    <button className="link" onClick={() => open({ kind: 'activity' })}>
                      View all
                    </button>
                  </div>
                  <Activity u={u} />
                </aside>
              </div>
            </div>
          </>
        ) : (
          <div className="wrap sub">
            {tab === 1 ? (
              <Career tools={u} />
            ) : tab === 2 ? (
              <Vault u={u} />
            ) : tab === 3 ? (
              <Desk u={u} />
            ) : (
              <Royalties u={u} />
            )}
          </div>
        )}
      </main>
      <footer className="wrap">
        <span>
          <LockKeyhole size={15} />
          {!ready
            ? 'Connecting to workspace'
            : local
              ? 'Local preview · This tab only'
              : sampleMode
                ? 'Sample workspace · Fictional case data'
                : 'Private workspace · Historical review only'}
        </span>
        <button className="link" onClick={switchMode}>
          {sampleMode ? 'Open personal workspace' : 'Explore sample workspace'}
        </button>
      </footer>
      {pop && (
        <Modal
          key={pop.kind}
          title={titles[pop.kind]}
          close={() => !busy.current && open(null)}
          error={error}
          wide={pop.kind === 'print'}
        >
          <fieldset disabled={active || !ready}>
            {pop.kind === 'profile' && <EditProfile u={u} />}
            {pop.kind === 'addJob' && <EditJob u={u} id={pop.id} />}
            {pop.kind === 'print' && <EmployerView mode={mode} local={local} />}
            {pop.kind === 'import' && <Importer u={u} />}
            {pop.kind === 'interview' && <Interview u={u} id={pop.id} chapter={pop.chapter} />}
            {pop.kind === 'detail' && c && <Detail u={u} c={c} />}
            {pop.kind === 'activity' && <Activity u={u} all />}
            {pop.kind === 'match' && <Match u={u} id={pop.id} />}
            {pop.kind === 'result' && t && <Result u={u} t={t} />}
            {pop.kind === 'invite' && pop.id && <Invite u={u} id={pop.id} />}
            {pop.kind === 'settings' && (
              <div className="stack">
                <div className="notice">
                  <b>{sampleMode ? 'Sample workspace' : 'Personal workspace'}</b>
                  <p>
                    {sampleMode
                      ? 'The companies, roles, cases and royalties here are examples. Switch to a clean personal workspace for your own career.'
                      : 'Only you can access this private deployment. Keep confidential records out of the pilot. Credits are simulations.'}
                  </p>
                  <button className="btn" onClick={switchMode}>
                    {sampleMode ? 'Open personal workspace' : 'Open sample workspace'}
                  </button>
                </div>
                <button className="link" onClick={() => open({ kind: 'profile' })}>
                  Edit my profile
                </button>
                <button className="link" onClick={() => open({ kind: 'guide' })}>
                  How the studio works
                </button>
                <button
                  className="link"
                  onClick={() => download(db, 'Private-Webume-' + mode + '.json')}
                >
                  <Download />
                  Download private data
                </button>
                <small>
                  Includes review notes, organization records and member details. Keep this file
                  private. Resetting also removes organizations you own and their invitations.
                </small>
                <hr />
                <Ask
                  label={sampleMode ? 'Reset sample data' : 'Erase personal workspace'}
                  button={sampleMode ? 'Reset samples' : 'Erase all records'}
                  run={async () => {
                    const r = await save({ type: 'clear', confirm: 'CLEAR' }, 'Workspace reset')
                    if (r) go(0)
                  }}
                />
              </div>
            )}
            {pop.kind === 'guide' && (
              <div className="stack">
                <p>
                  Each career chapter can become a source of practical knowledge. Explore the sample
                  first, then switch workspaces using your initials.
                </p>
                <button className="link" onClick={() => go(1)}>
                  <BriefcaseBusiness />
                  Build your Webume
                </button>
                <small>
                  Import a Webume JSON file or add roles by hand. Print only the details meant for
                  employers.
                </small>
                <a
                  className="link interview-entry"
                  href={ready ? '/interview?mode=' + mode : undefined}
                >
                  <AudioLines />
                  Start a voice interview
                </a>
                <button className="link" onClick={() => open({ kind: 'interview' })}>
                  <BookOpenCheck />
                  Capture a case
                </button>
                <small>
                  Describe a past incident, the decisive clue and the evidence. Submit for review.
                  Sample reviews are simulated. Personal cases require another authorized account.
                </small>
                <button className="link" onClick={() => open({ kind: 'match' })}>
                  <Search />
                  Test a match
                </button>
                <small>
                  In Sample, fill a sample ticket, lock the comparison and score the outcome. Each
                  accepted use adds a simulated $25 credit.
                </small>
                <button className="btn" onClick={switchMode}>
                  {sampleMode ? 'Open personal workspace' : 'Try sample data'}
                </button>
              </div>
            )}
          </fieldset>
        </Modal>
      )}
      {message && !pop && (
        <div className="toast" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
    </>
  )
}
function Assigned({ token }: { token: string }) {
  const [data, show] = useState<{ entry?: Case; ticket?: Ticket; target: string }>(),
    [msg, set] = useState(''),
    [busy, work] = useState(false)
  useEffect(() => {
    post({ token })
      .then(show)
      .catch((e) => set(e.message))
  }, [token])
  async function send(cmd: Command) {
    work(true)
    try {
      await post({ token, cmd })
      show(undefined)
      set('Decision recorded. This link has closed.')
    } catch (e) {
      set((e as Error).message)
    } finally {
      work(false)
    }
  }
  return (
    <main className="assigned panel pad">
      <h2>Assigned review</h2>
      <p>{msg || (!data ? 'Loading…' : 'Review the permitted record only.')}</p>
      {data && (
        <>
          {data.ticket ? (
            <Outcome t={data.ticket} c={data.entry} />
          ) : (
            data.entry && <Facts item={data.entry} />
          )}
          <Decision
            id={data.target}
            send={send}
            t={data.ticket}
            disabled={busy}
            blocked={!!data.ticket && data.entry?.status !== 'Approved'}
          />
        </>
      )}
      <a href={'/?mode=personal'}>Return to Webume</a>
    </main>
  )
}
