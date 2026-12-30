// React and simulated DOM events, rendered against compiled Worker and real disposable D1.
import { JSDOM } from 'jsdom'
import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate } from './migrate.mjs'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Miniflare } from 'miniflare'
import { setTimeout as pause } from 'node:timers/promises'
test('studio to interviewer and back, with independent reviewer and D1', async (t) => {
  const base = resolve('dist/server')
  const mf = new Miniflare({
    modules: readdirSync(base, { recursive: true })
      .filter((p) => p.endsWith('.js'))
      .sort((a, b) => Number(b === 'index.js') - Number(a === 'index.js'))
      .map((p) => ({ type: 'ESModule', path: resolve(base, p) })),
    modulesRoot: base,
    d1Databases: ['DB'],
    compatibilityDate: '2026-05-15',
    compatibilityFlags: ['nodejs_compat'],
    cf: false,
    bindings: {
      WEBUME_STUDIO_ACCOUNTS:
        'acquisition-buyer acquisition-host acquisition-tour activation-test bay-reader beta-owner executive-owner nia owner peer phase20 profile-owner renewals-owner retention-owner roll-reader rollout-owner visitor'
          .split(' ')
          .map((n) => n + '@example.org')
          .join(','),
    },
  })
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('DB')
  await migrate(db)
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' })
  const w = dom.window
  Object.defineProperty(w.document, 'visibilityState', { configurable: true, value: 'visible' })
  for (const k of [
    'window',
    'document',
    'location',
    'history',
    'sessionStorage',
    'localStorage',
    'HTMLElement',
    'Node',
    'HTMLInputElement',
    'HTMLSelectElement',
    'HTMLTextAreaElement',
  ])
    globalThis[k] = w[k]
  const files = new Map(),
    buttons = new Set(),
    saves = []
  let prints = 0,
    actor = 'owner',
    pending = 0
  const orig = globalThis.fetch
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  w.HTMLAnchorElement.prototype.click = function () {
    files.set(this.download, this.href)
  }
  w.scrollTo = () => {}
  w.print = () => prints++
  const read = async (name) => {
    assert.ok(files.has(name), name)
    return (await orig(files.get(name))).text()
  }
  const request = (url, init = {}) =>
    mf.dispatchFetch('http://localhost' + url, {
      ...init,
      headers: {
        ...init.headers,
        'oai-authenticated-user-id': actor,
        'oai-authenticated-user-email': actor + '@example.org',
      },
    })
  const get = async (mode = 'sample') =>
    (await (await request('/api/studio?mode=' + mode)).json()).data
  globalThis.fetch = async (url, info) => {
    if (!url.startsWith('/api/')) return orig(url, info)
    pending++
    try {
      const res = await request(url, info)
      const data = await res.text()
      if (info?.body && res.ok) saves.push(JSON.parse(info.body).cmd?.type)
      return new Response(data, {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      })
    } finally {
      pending--
    }
  }
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  const Home = (await import('../app/page.tsx')).default
  const Room = (await import('../app/interview/room.tsx')).default
  const Beta = (await import('../app/beta/desk.tsx')).default
  const Payments = (await import('../app/commerce/payments.tsx')).default
  const Discover = (await import('../app/discover/discover.tsx')).default
  const Executive = (await import('../app/executive/desk.tsx')).default
  const Renewals = (await import('../app/renewals/desk.tsx')).default
  const Retention = (await import('../app/retention/desk.tsx')).default
  const Activation = (await import('../app/activate/studio.tsx')).default
  const Plans = (await import('../app/plans/desk.tsx')).default
  const Launch = (await import('../app/launch/desk.tsx')).default
  const Access = (await import('../app/access/desk.tsx')).default
  const Dashboard = (await import('../app/revenue/dashboard.tsx')).default
  const Market = (await import('../app/marketplace/storefront.tsx')).default
  const Hub = (await import('../app/partners/hub.tsx')).default
  const { Invitation } = await import('../app/employer/receiver.tsx')
  const Profile22 = (await import('../app/employer/profile.tsx')).default
  const Stories = (await import('../app/stories/studio.tsx')).default
  const all = (s, root = document) => [...root.querySelectorAll(s)]
  const one = (s, root = document) => root.querySelector(s)
  const text = (n) => (n?.textContent || '').replace(/\s+/g, ' ').trim()
  const area = () => one('dialog[open]') || document
  const label = (n) => n.getAttribute('aria-label') || text(n)
  const has = (v) =>
    assert.ok(
      text(document.body).includes(v),
      'Expected ' + v + ' in ' + text(area() === document ? document.body : area()).slice(0, 450),
    )
  const settle = async () => {
    await pause(12)
    for (let i = 0; i < 400 && (pending || one('[aria-busy="true"]')); i++) await pause(10)
    await pause(14)
  }
  const pages = {
    '/': Home,
    '/beta': Beta,
    '/commerce': Payments,
    '/discover': Discover,
    '/rollout': () => React.createElement(Beta, { rollout: true }),
    '/executive': Executive,
    '/renewals': Renewals,
    '/retention': Retention,
    '/activate': Activation,
    '/plans': Plans,
    '/launch': Launch,
    '/access': Access,
    '/marketplace': Market,
    '/revenue': Dashboard,
    '/partners': Hub,
    '/interview': Room,
    '/stories': Stories,
    '/employer': Profile22,
    '/p': Invitation,
  }
  let root
  const mount = async (path = '/') => {
    root?.unmount()
    w.history.replaceState(null, '', path)
    root = createRoot(one('#root'))
    const page = w.location.pathname.startsWith('/p/')
      ? () =>
          React.createElement(Invitation, {
            path: w.location.pathname.slice(3),
            switchAccount: '/signout-with-chatgpt',
          })
      : pages[w.location.pathname]
    assert(page, 'Unknown page ' + path)
    root.render(React.createElement(page))
    await settle()
    await pause(40)
    await settle()
  }
  t.after(() => {
    root?.unmount()
    globalThis.fetch = orig
    w.close()
  })
  const press = async (n) => {
    assert.ok(n)
    assert.ok(!n.matches(':disabled'), 'disabled ' + label(n))
    buttons.add(label(n).slice(0, 45))
    n.click()
    await settle()
  }
  const btn = (s, i = 0, scope = area()) =>
    all('button', scope).filter((b) => (typeof s === 'string' ? label(b) === s : s.test(label(b))))[
      i
    ]
  const click = async (s, i = 0) => {
    const b = btn(s, i)
    assert.ok(
      b,
      'Missing ' +
        s +
        ' among ' +
        all('button', area()).map(label).join(', ').slice(0, 500) +
        ' alert ' +
        text(one('[role="alert"]')),
    )
    await press(b)
  }
  const field = (s) =>
    all('input,textarea,select', area()).find((n) =>
      (n.getAttribute('aria-label') || text(n.closest('label'))).startsWith(s),
    )
  const set = async (s, v, expected = v) => {
    let n = field(s)
    assert.ok(n, 'Missing field ' + s)
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(n), 'value').set.call(n, v)
    n.dispatchEvent(new w.Event(n.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    await pause(6)
    assert.equal(n.value, expected)
  }
  const fill = async (obj) => {
    for (const [k, v] of Object.entries(obj)) await set(k, v)
  }
  const check = async (n = 0) => {
    const tick = all('input[type=checkbox]', area())[n]
    assert.ok(tick)
    tick.click()
    await settle()
  }
  const upload = async (data) => {
    const el = one('input[type=file]')
    Object.defineProperty(el, 'files', {
      configurable: true,
      value: [new File([data], 'career.json')],
    })
    el.dispatchEvent(new w.Event('change', { bubbles: true }))
    await settle()
  }
  const close = () => click('Close')
  const openRow = async (str) => {
    const r = all('.caseRow').find((b) => text(b).includes(str))
    assert.ok(r, 'Row missing ' + str)
    await press(r)
  }
  const back = () => click('Webume home')
  const profile = {
    basics: { name: 'Audit Profile', title: 'Analyst' },
    experience: [
      { role: 'Imported', company: 'Test Co' },
      { role: 'Omitted', company: 'Other Co' },
    ],
  }
  const begin = async (title) => {
    await fill({ 'Case title': title, 'Equipment model': 'Inventory audit' })
    await click('Continue')
  }
  const finish = async () => {
    await fill({
      'What did': 'Shipment counts differed on Tuesdays',
      'What made': 'Only the overnight ledger changed',
    })
    await click('Back')
    await click('Continue')
    assert.equal(field('What did').value, 'Shipment counts differed on Tuesdays')
    await click('Continue')
    await fill({
      'Confirmed cause': 'Duplicate report in second system',
      Evidence: 'Redacted sample journal',
      'When would': 'Other ledger types have different schedules',
    })
    await click('Continue')
    assert.ok(btn('Submit for review').disabled)
    await check()
    await click('Submit for review')
  }
  const decision = async (review = true, yes = true) => {
    await set(
      review ? 'Review rationale' : 'What did the original',
      'Confirmed by the original closed record.',
    )
    if (!review) {
      await set('Assisted review', '5.5')
      await check()
    }
    await set('Decision', yes ? 'yes' : 'no')
    await click(review ? 'Submit decision' : 'Record outcome')
  }
  await mount()
  has('Welcome back')
  await click('Navigation')
  await click('Navigation')
  await click('Overview')
  await click('Getting started')
  await click('Build your Webume')
  await back()
  for (let i = 0; i < 4; i++) {
    await press(all('.stats button')[i])
    assert.ok(one('main h1'))
    await back()
  }
  await click('View all', 1)
  await press(one('dialog .feed button'))
  await close()
  await press(one('.feed button'))
  await close()
  await click('View all')
  has('Knowledge vault')
  await back()
  await click('Sample')
  await click('How the studio works')
  await click('Test a match')
  await close()
  await click('Workspace settings')
  await click('Edit my profile')
  await set('Display name', 'Morgan Audit')
  await click('Save profile')
  await mount()
  has('Welcome back, Morgan')
  await click('View Webume')
  await click('Edit profile')
  await fill({
    'Professional headline': 'Demo director',
    Location: 'FL',
    'Professional story': 'Text <script> & notes',
    Skills: 'Audit, Planning, Audit',
  })
  await click('Save profile')
  await click('Export Webume JSON')
  const p = JSON.parse(await read('Webume-profile.json'))
  assert.deepEqual(p.skills, ['Audit', 'Planning'])
  assert.ok(!p.cases)
  await click('Employer view')
  await click('Print or save PDF')
  assert.equal(prints, 1)
  await click('Save web profile')
  const html = await read('Webume-career.html')
  assert.ok(html.includes('&lt;script&gt;') && !html.includes('Evidence reference'))
  await close()
  await click('Add chapter')
  await fill({
    Role: 'Staging',
    Company: 'Example',
    Started: '2020',
    Ended: '2023',
    'What did': 'Retail audits',
    Responsibilities: 'Check A\nCheck B',
  })
  await click(/Add a measurable/)
  await set('Result', '12')
  assert.ok(btn('Save chapter').disabled)
  has('Enter both Result')
  await set('Measurement', 'sites')
  await click('Save chapter')
  await mount('/#career')
  has('Staging')
  assert.equal((await get()).chapters[0].metrics[0].label, 'sites')
  await click('Edit chapter')
  await set('Role', 'Updated role')
  await click('Save chapter')
  await click('Edit chapter')
  await click('Remove chapter')
  await click('Cancel')
  await click('Remove chapter')
  await click('Confirm')
  assert.ok(!(await get()).chapters.some((c) => c.role === 'Updated role'))
  await click('Import profile')
  await click('Download current profile as a template')
  assert.equal(JSON.parse(await read('Webume-format.json')).basics.name, 'Morgan Audit')
  await upload('{')
  has('Choose a Webume')
  await upload(JSON.stringify(profile))
  await check(1)
  await click('Import selected profile')
  const roleOrder = all('article h3').map(text)
  await mount('/#career')
  assert.ok((await get()).chapters.some((c) => c.role === 'Imported'))
  assert.ok(!(await get()).chapters.some((c) => c.role === 'Omitted'))
  assert.deepEqual(all('article h3').map(text), roleOrder)
  await click('Capture a case')
  await set('Case title', 'Draft for discard')
  await click('Save draft')
  await click('Knowledge vault')
  await set('Search cases', 'nonexistent')
  has('No cases match')
  await set('Search cases', 'discard')
  await set('Filter by status', 'Draft')
  await openRow('Draft for discard')
  await click('Continue interview')
  assert.equal(field('Case title').value, 'Draft for discard')
  await close()
  await openRow('Draft for discard')
  await click('Discard draft')
  await click('Confirm')
  has('No cases match')
  await back()
  await click('Capture a case')
  await begin('Inventory clues')
  await finish()
  await mount('/#desk')
  await openRow('Inventory clues')
  await decision(true, false)
  await click('Knowledge vault')
  await set('Filter by status', 'Returned')
  await openRow('Inventory clues')
  await click('Revise case')
  for (let i = 0; i < 3; i++) await click('Continue')
  await check()
  await click('Submit for review')
  await click('Review desk')
  await openRow('Inventory clues')
  await decision()
  await click('Knowledge vault')
  await openRow('Inventory clues')
  await click('Test a match')
  assert.equal(field('Equipment model').value, 'Inventory audit')
  await close()
  await openRow('Inventory clues')
  await click('Withdraw case')
  await click('Confirm')
  await set('Filter by status', 'Withdrawn')
  await openRow('Inventory clues')
  has('Withdrawn')
  await close()
  await click('Review desk')
  assert.ok(btn('Export buyer report').disabled)
  await click('Test a match')
  await click('Fill a sample ticket')
  const ticket = field('Ticket ID').value
  await click('Lock and compare')
  has('Locked match')
  await decision(false)
  await mount('/#desk')
  await openRow(ticket)
  has('Matched the recorded cause')
  await close()
  await set('Buyer filter', 'Harbor')
  await click('Export buyer report')
  assert.ok((await read('Private-review.csv')).includes(ticket))
  await click('Test a match')
  await click('Fill a sample ticket')
  await set('Ticket ID', ticket)
  await click('Lock and compare')
  has('already been recorded')
  await set('Ticket ID', 'Unsupported')
  await set('Equipment model', 'XYZ 90')
  await click('Lock and compare')
  has('Declined')
  await decision(false, false)
  await click('Royalties')
  has('$225')
  await click('Export statement')
  assert.ok((await read('Webume-test-statement.csv')).includes(ticket))
  await openRow(ticket)
  await close()
  await click('Sample')
  await click('Download private data')
  assert.equal(JSON.parse(await read('Private-Webume-sample.json')).credits.length, 9)
  await click('Reset sample data')
  await click('Reset samples')
  await mount()
  has('$200')
  await click('Getting started')
  await click('Open personal workspace')
  await click('Knowledge vault')
  await click('Capture a case')
  await click('Import Webume')
  await close()
  await click('Getting started')
  await click('Capture a case')
  await click('Add a chapter')
  await fill({ Role: 'Manager', Company: 'Training Co' })
  await click('Save chapter')
  await click('Capture a case')
  await begin('Private incident')
  await finish()
  await openRow('Private incident')
  await click('Assign reviewer')
  const invite = async () => {
    await set('Reviewer email', 'peer@example.org')
    await click('Create review link')
    return new URL(field('Single-use link').value).hash
  }
  const link = await invite()
  await mount('/' + link)
  has('unavailable for this account')
  actor = 'peer'
  await mount('/' + link)
  has('Private incident')
  await decision()
  has('Decision recorded')
  await mount('/' + link)
  has('unavailable for this account')
  actor = 'owner'
  await mount('/#desk')
  await click('Test a match')
  await fill({
    'Buyer code': 'A',
    'Ticket ID': 'P1',
    'Equipment model': 'Inventory audit',
    'Initial observation': 'Shipment counts differed on Tuesdays. Overnight ledger changed.',
    'Usual answer': 'Different hours',
    'Usual review': '22',
  })
  await click('Lock and compare')
  await click('Assign outcome reviewer')
  const link2 = await invite()
  actor = 'peer'
  await mount('/' + link2)
  await decision(false)
  has('Decision recorded')
  actor = 'owner'
  await mount('/#royalties')
  has('$25')
  assert.equal((await get('personal')).credits.length, 1)
  await click('Private')
  await click('Erase personal workspace')
  await click('Erase all records')
  await mount()
  assert.equal((await get('personal')).chapters.length, 0)
  await click('Explore sample workspace')
  has('$200')
  console.log('Studio labels', buttons.size, 'writes', saves.filter(Boolean).length)
  const roomPath = one('a[aria-label="Voice interview"]').getAttribute('href')
  assert.equal(roomPath, '/interview?mode=sample')
  await mount(roomPath)
  assert.equal(one('a.brand').getAttribute('href'), '/?mode=sample')
  await mount('/interview')
  await click('Start written interview')
  await set('Your answer', 'Store inventory was missing on the shelf.')
  await click('Continue')
  has('What did you see on the floor')
  await set('Your answer', 'The second display was empty.')
  await click('Finish early')
  has('Private draft')
  assert.equal(field('Decisive clue').value, 'The second display was empty.')
  await click('Discard')
  await click('Cancel')
  await click('Discard')
  await click('Discard notes')
  assert.equal((await get('personal')).cases.length, 0)
  await click('Start written interview')
  const replies = [
    'Only the overnight shift had returns',
    'The register clock lagged by a day',
    'Daily returns',
    'I was not sure',
    'Redacted journal',
    'Other stores use different reporting',
    'Overnight returns',
  ]
  for (const [i, v] of replies.entries()) {
    if (i === 4) has('Which part of the story can you verify')
    await set('Your answer', v)
    await click(i === 6 ? 'Review notes' : 'Continue')
  }
  assert.equal(field('First observation').value, replies[0])
  await fill({
    Role: 'Lead',
    Company: 'Fictional Company',
    'Story title': 'Edited overnight returns',
    'Confirmed cause': '',
  })
  await click('Save private draft')
  has('Open knowledge vault')
  const saved = await get('personal'),
    draft = saved.cases[0]
  assert.equal(saved.chapters.length, 1)
  assert.equal(draft.cause, '')
  assert.equal(draft.consent, false)
  assert.equal(draft.status, 'Draft')
  assert.equal(draft.chapter, saved.chapters[0].id)
  assert.equal(draft.title, 'Edited overnight returns')
  assert.ok(!JSON.stringify(saved).includes('I was not sure'))
  await click('New interview')
  await mount('/#vault')
  await openRow(draft.title)
  await click('Continue interview')
  assert.equal(field('Case title').value, draft.title)
  await close()
  let speech,
    stops = 0
  const recognizers = []
  w.SpeechRecognition = class {
    start() {
      recognizers.push(this)
    }
    abort() {
      stops++
    }
  }
  w.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
    }
  }
  globalThis.SpeechSynthesisUtterance = w.SpeechSynthesisUtterance
  w.speechSynthesis = { getVoices: () => [], speak: (u) => (speech = u), cancel: () => {} }
  await mount('/interview')
  assert.ok(btn('Call Ellis · Guided').disabled)
  await check()
  await click('Call Ellis · Guided')
  assert.match(speech.text, /Ellis, your AI interviewer at web-oo-may\./)
  assert.ok(!speech.text.includes('Webume'))
  await click('Speak now')
  has('Listening')
  await click('Mute')
  has('Microphone muted')
  await click('Unmute')
  recognizers
    .at(-1)
    .onresult({ results: [{ isFinal: true, 0: { transcript: 'The morning shift changed.' } }] })
  recognizers.at(-1).onend()
  await settle()
  has('You mentioned the timing')
  await click('End call')
  assert.equal(field('First observation').value, 'The morning shift changed.')
  assert.ok(stops > 0)
  await mount('/interview')
  await check()
  await click('Call Ellis · Guided')
  await click('Speak now')
  recognizers.at(-1).onerror({ error: 'not-allowed' })
  await settle()
  has('Microphone access was denied')
  assert.ok(field('Your answer'))
  await click('Skip question')
  await click('Finish early')
  assert.equal((await get('personal')).cases.length, 1)
  // The interview has no public side effects. Exercise the optional linked story against D1.
  await mount('/interview')
  await click('Type instead')
  await set('Your answer', 'The morning count on the sales floor was wrong.')
  await click('Continue')
  await set('Your answer', 'The same shelf appeared twice near the shift change.')
  await click('Finish early')
  await fill({
    'Story title': 'Finding a duplicate shelf',
    'Evidence reference': 'PRIVATE-RECEIPT-42',
  })
  await check()
  await fill({
    'What I did': 'I compared both ledgers and checked the shelf.',
    'What changed': 'Both counts agreed after the duplicate was removed.',
  })
  await click('Save private draft')
  const viewLink = all('a')
    .find((x) => text(x) === 'Open career story')
    ?.getAttribute('href')
  assert.match(viewLink, /^\/stories\?mode=personal#/)
  const state = await get('personal')
  const sid = state.cases[0].id
  assert.equal(state.stories[0].id, sid)
  assert.equal(state.stories[0].included, false)
  assert.equal(state.cases[0].consent, false)
  await mount(viewLink)
  has('4 of 4 complete')
  assert.equal(field('What I did').value, 'I compared both ledgers and checked the shelf.')
  assert.ok(!text(document.body).includes('PRIVATE-RECEIPT-42'))
  await click('Employer view')
  assert.ok(!text(one('.portfolio')).includes('Finding a duplicate shelf'))
  await close()
  await click('Inventory control')
  await set('Custom skill', 'Lead training')
  await click('Add skill')
  await click('Remove Lead training')
  await set('Story headline', 'Private <script> example')
  await set('Source interview', draft.id, sid)
  await settle()
  await click('Keep editing')
  assert.equal(field('Story headline').value, 'Private <script> example')
  const recent = await (await request('/api/studio?mode=personal')).json()
  const otherWrite = await request('/api/studio', {
    method: 'POST',
    headers: { 'X-Webume-Action': 'studio', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'personal',
      version: recent.version,
      cmd: { type: 'profile', data: { ...recent.data.profile, name: 'Another tab' } },
    }),
  })
  assert.equal(otherWrite.status, 200)
  await click('Save private story')
  has('another tab')
  await click('Check latest version')
  has('Workspace refreshed')
  await click('Save private story')
  assert.ok(btn('Include in employer view').disabled)
  await check()
  await click('Include in employer view')
  await mount(viewLink)
  await click('View full Webume')
  assert.ok(text(one('.portfolio')).includes('Private <script> example'))
  await click('Save web profile')
  const employer = await read('Webume-career.html')
  assert.match(employer, /Private &lt;script&gt; example/)
  assert.match(employer, /Inventory control/)
  assert.ok(
    !employer.includes('PRIVATE-RECEIPT-42') &&
      !employer.includes('Finding a duplicate shelf') &&
      !employer.includes(sid),
  )
  const publicCopy = await (await request('/api/studio?mode=personal&view=employer')).json()
  assert.deepEqual(Object.keys(publicCopy).sort(), ['chapters', 'profile'])
  assert.ok(!JSON.stringify(publicCopy).includes('PRIVATE-RECEIPT-42'))
  assert.ok(!JSON.stringify(publicCopy).includes(sid))
  await close()
  const caseLink = all('a')
    .find((x) => text(x) === 'Open source case')
    ?.getAttribute('href')
  await mount(caseLink)
  assert.ok(text(area()).includes('PRIVATE-RECEIPT-42'))
  await close()
  await click('My Webume')
  await click('Employer view')
  assert.ok(text(one('.portfolio')).includes('Private <script> example'))
  await close()
  await mount(viewLink)
  await click('Remove from employer view')
  await click('Employer view')
  assert.ok(!text(one('.portfolio')).includes('Private <script> example'))
  await close()
  await set('What changed', 'temporary edit')
  await click('Undo edits')
  await click('Delete story')
  await click('Delete story only')
  assert.equal((await get('personal')).stories.length, 0)
  assert.equal((await get('personal')).cases.length, 2)
  await mount('/stories?mode=sample#c1')
  has('The midnight inventory gap')
  await set('Story headline', 'Unsaved working text')
  await set('Source interview', 'c2', 'c1')
  await settle()
  await click('Discard edits and switch')
  has('Coaching new shift leads')
  assert.equal(field('What I did').value, '')
  await click('Save private story')
  assert.ok(!btn('Include in employer view'))
  assert.equal((await get('personal')).stories.length, 0)
  await mount('/stories?mode=sample#c1')
  await check()
  await click('Include in employer view')
  await click('Employer view')
  assert.ok(text(one('.portfolio')).includes('The midnight inventory gap'))
  const beforeHide = await (await request('/api/studio?mode=sample')).json()
  const removeFromOtherTab = await request('/api/studio', {
    method: 'POST',
    headers: { 'X-Webume-Action': 'studio', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'sample',
      version: beforeHide.version,
      cmd: { type: 'hideStory', id: 'c1' },
    }),
  })
  assert.ok(removeFromOtherTab.ok)
  files.delete('Webume-career.html')
  await click('Save web profile')
  has('Your Webume changed')
  assert.equal(files.has('Webume-career.html'), false)
  assert.ok(!text(one('.portfolio')).includes('The midnight inventory gap'))
  await click('Save web profile')
  assert.doesNotMatch(await read('Webume-career.html'), /The midnight inventory gap/)
  await close()
  const oldCount = (await get()).credits.length
  await mount('/?mode=sample')
  assert(one('a[href="/partners?mode=sample"]'))
  await mount('/partners?mode=sample')
  has('Harbor Packaging')
  assert.equal(field('Case revision').value, 'c0')
  await check()
  await click('Request expert review')
  has('Awaiting review')
  await click('Switch to reviewer')
  has('Anonymized lot comparison A-19')
  await check()
  await click('Record review')
  await click('Switch to owner')
  has('Ready to license')
  await check()
  await click('Activate license')
  has('0 of 5 uses')
  await click('Switch to reader')
  await check()
  await click('Lock baseline and match')
  has('Licensed clue')
  assert(!text(document.body).includes('Packaging variation in a single lot'))
  await click('Lock assisted answer')
  await click('Switch to reviewer')
  has('Packaging variation in a single lot')
  await check()
  await click('Record outcome')
  await click('Switch to owner')
  has('1 of 5 uses')
  await click('Tickets')
  has('Confirmed')
  await click('Export results')
  assert.match(await read('Webume-ticket-summary.csv'), /HP-401/)
  await click('Pilot reports')
  has('Closed incident review')
  has('No comparable pairs yet')
  assert.equal(
    field('Report recipient').selectedOptions[0].textContent.includes('lee@example.org'),
    true,
  )
  assert(!one('.pilot-sheet').textContent.includes('HP-401'))
  await check()
  await click('Share pilot report')
  has('Waiting for the reader to acknowledge.')
  await mount('/partners?mode=sample&org=harbor&tab=reports')
  await click('Open pilot report')
  has('Private pilot report')
  assert(one('body > dialog[open] .pilot-sheet'), 'Only the top-level report should print')
  const firstPrint = prints
  await click('Print or save PDF')
  assert.equal(prints, firstPrint + 1)
  await click('Save offline report')
  const file = 'Webume-sample-report.html'
  const portable = await read(file)
  assert.match(portable, /Fictional sample/)
  assert.match(portable, /Handoff checklist/)
  assert.match(portable, /1 of 1/)
  assert.doesNotMatch(
    portable,
    /HP-401|lee@|nia@|SAMPLE-019|Harbor Packaging|@example|<script|<form|data-|A-19|\$25|<button|<input|<a /i,
  )
  await close()
  await click('Switch to reader')
  await click('Open pilot report')
  await check()
  await click('Acknowledge report')
  has('Follow-up requested')
  assert(!btn('Withdraw report'))
  await click('Switch to owner')
  await click('Pilot reports')
  has('Follow-up requested')
  await mount('/marketplace?mode=sample&org=harbor&as=reader')
  const reportLink = one('a[href="/partners?mode=sample&org=harbor&tab=reports&as=reader"]')
  assert(reportLink)
  await mount(reportLink.getAttribute('href'))
  assert(!btn('Withdraw report'))
  await click('Open pilot report')
  assert(one('body > dialog[open] .pilot-sheet'))
  const savedPilot = await get()
  const team = savedPilot.organizations.find((o) => o.id === 'harbor')
  const report = team.members.find((m) => m.id === 'reader').report
  const version = (await (await request('/api/studio?mode=sample')).json()).version
  const removed = await request('/api/partners', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webume-Action': 'partners',
    },
    body: JSON.stringify({
      mode: 'sample',
      orgId: 'harbor',
      version,
      cmd: { type: 'withdrawReport', id: report.id },
    }),
  })
  assert.equal(removed.status, 200)
  files.delete(file)
  await click('Save offline report')
  has('Could not verify this report')
  assert(!files.has(file))
  await close()
  await mount('/partners?mode=sample&org=harbor&tab=reports')
  assert(!btn('Open pilot report'))
  await check()
  await click('Share pilot report')
  await click('Withdraw report')
  await click('Confirm withdrawal')
  assert(!btn('Open pilot report'))
  await click('Activity')
  await click('Export activity')
  assert.match(await read('Webume-organization-activity.csv'), /SAMPLE-019/)
  await click('Pause organization')
  await click('Confirm pause')
  has('Member access is paused')
  await click('Resume organization')
  await click('Licenses')
  await click('Revoke license')
  await click('Confirm revocation')
  await mount('/partners?mode=sample')
  has('Revoked')
  assert.equal((await get()).credits.length, oldCount + 1)
  await mount('/partners')
  await set('Organization name', 'Harbor West')
  await click('Create organization')
  await set('Member email', 'nia@example.org')
  await click('Create invitation')
  has('Invited')
  actor = 'nia'
  await mount('/partners')
  has('Invitation to join')
  await check()
  await click('Accept invitation')
  has('The owner must check')
  assert(!btn('Members'))
  actor = 'owner'
  await mount('/partners')
  await click('Members')
  await fill({ 'Exact model': 'Atlas 40', 'Qualification reference': 'Reference 145' })
  await check()
  await click('Record qualification')
  has('Checked through')
  await click('Remove member')
  await click('Confirm removal')
  actor = 'nia'
  await mount('/partners')
  assert(!text(document.body).includes('Harbor West'))
  actor = 'owner'
  await mount('/partners')
  await click('New organization')
  await set('Organization name', 'Harbor East')
  await click('Create organization')
  assert.equal(field('Organization').options.length, 2)
  await set('Organization', field('Organization').options[1].value)
  await settle()
  assert.equal(text(one('.p-title h2')), 'Harbor West')
  assert.equal((await get('personal')).organizations.length, 2)
  await mount('/revenue?mode=sample')
  await click('Run sample pilot')
  has('3 funded matches')
  assert(one('a[href="/partners?mode=sample&org=demo-coast&tab=reports"]'))
  await mount('/partners?mode=sample&org=demo-coast&tab=reports')
  has('2 of 3')
  has('0 of 3')
  await mount('/revenue?mode=sample&org=demo-coast')
  has('$450')
  has('$50')
  assert.equal(field('Billing organization').value, 'demo-coast')
  await click('Royalties')
  await click('Simulate distribution')
  await click('Confirm test distribution')
  has('Distributed')
  await click('Export royalties')
  const royaltyExport = await read('Webume-test-royalties.csv')
  assert.match(royaltyExport, /Distributed/)
  assert.doesNotMatch(royaltyExport, /CC-603/)
  await click('Invoices')
  const beforePrint = prints
  await click('Print invoice')
  assert.equal(prints, beforePrint + 1)
  await click('Simulate refund')
  await click('Confirm full refund')
  has('$25 held')
  has('$25 to reconcile')
  await click('Reports')
  await click('Export financial report')
  await click('Export invoices')
  assert.match(await read('Webume-test-invoices.csv'), /Refunded/)
  assert.match(await read('Webume-test-revenue.csv'), /Coastline Cartons/)
  await mount('/revenue?mode=sample&org=demo-coast')
  has('$25 held')
  assert(!btn('Run sample pilot'))
  await click('Create Team invoice')
  await click('Simulate payment')
  await click('Stop renewal')
  await click('Confirm cancellation')
  has('Renewal stopped')
  await click('Resume renewal')
  await click('Confirm monthly renewal')
  has('Renewal resumed')
  await click('Simulate dispute')
  await click('Confirm dispute')
  has('Disputed')
  assert(!btn('Simulate renewal'))
  await click('Resolve dispute')
  await click('Confirm resolution')
  await click('Checks')
  await click('Check payments now')
  has('2 checked · 0 failed')
  await click('Simulate destination check')
  has('Destination checks passed')
  await click('New customer')
  await click('Cancel setup')
  await mount('/revenue?mode=sample&setup=1')
  await set('Customer name', 'Eastbridge Logistics')
  await set('Test package', 'team')
  has('12 matched comparisons')
  await check()
  await click('Create customer and invoice')
  has('Customer and test invoice saved')
  has('2 of 5 complete')
  const customer = field('Billing organization').value
  assert.equal(
    (await get()).organizations.find((o) => o.id === customer).name,
    'Eastbridge Logistics',
  )
  await click('Review package')
  await click('Simulate payment')
  await click('Checks')
  await click('Enable automatic checks')
  for (let i = 0; i < 80 && !text(document.body).includes('1 checked · 0 failed'); i++)
    await pause(50)
  await settle()
  has('1 checked · 0 failed')
  await mount('/revenue?mode=sample&org=' + customer)
  has('3 of 5 complete')
  await click('Checks')
  has('Automatic checks enabled')
  await click('Turn off automatic checks')
  has('Automatic checks off')
  await click('Manage payments')
  has('Manual renewal simulation')
  await mount('/revenue')
  has('Stripe test mode · disconnected')
  assert(!btn('Run sample pilot'))
  await click('Create Pilot invoice')
  assert(!btn('Simulate payment'))
  has('Stripe test checkout requires server configuration.')
  await click('Void invoice')
  await click('Confirm void')
  has('Invoice voided')
  await click('Refresh revenue')
  has('Void')
  await mount('/marketplace?mode=sample')
  has('4 cases available')
  await click('Retail')
  has('1 case available')
  await set('Search expertise', 'no-such-case')
  has('No cases match')
  await click('Clear filters')
  await click('Open When carton seams split')
  await click('Request owner approval instead')
  has('Requested')
  await click('Cancel request')
  has('Cancelled')
  await click('Explore')
  await click('Open When carton seams split')
  await check()
  await click('Simulate Pilot checkout')
  has('5 of 5 matches left')
  await check()
  await click('Lock and compare')
  has('4 of 5 matches left')
  has('Licensed clue')
  await click('Lock assisted answer')
  has('Awaiting grade')
  await click('Review sample answer')
  has('Fictional closed record')
  await check()
  await click('Record outcome')
  has('Review complete')
  await click('Return to buyer')
  has('Reviewer’s answer')
  has('Both lines used the same affected lot')
  assert(!text(document.body).includes('The closed report linked'))
  await mount('/marketplace?mode=sample#questions')
  has('Confirmed')
  has('Reviewer’s answer')
  await click('View as owner')
  await click('Hide listing')
  await click('Create listing')
  await fill({
    'Listing title': 'Seam splits on different lines',
    'Summary for buyers': 'A historical comparison of packaging incidents across shifts.',
  })
  await check()
  await click('Publish to readers')
  await click('View as buyer')
  has('Seam splits on different lines')
  await mount('/revenue?mode=sample&org=market-sample')
  has('$475')
  await mount('/marketplace')
  has('Manage listings')
  assert(!text(document.body).includes('Seam splits on different lines'))
  await mount('/access')
  await click('Open registration')
  const url = field('Registration link').value.replace('http://localhost', '')
  assert.match(url, /^\/access#join=/)
  const ownerPath = '/access?org=' + field('Pilot organization').value
  actor = 'visitor'
  await mount(url)
  has('Customer registration')
  await fill({ 'Display name': 'Jan Rivers', 'Area of interest': 'Historic process controls' })
  await check()
  await click('Submit request')
  has('Pending')
  const myRequest = location.pathname + location.search
  assert.match(myRequest, /^\/access\?entry=/)
  actor = 'owner'
  await mount(ownerPath)
  has('Jan Rivers')
  await set('Decision note', 'Scope confirmed for trial.')
  await click('Approve request')
  has('Approved')
  await click('Close registration')
  await click('Confirm closure')
  actor = 'visitor'
  await mount('/access')
  assert(one('a[href="' + myRequest + '"]'))
  await mount(myRequest)
  await click('Activate reader access')
  has('Reader access active')
  const readerPath = one('a[href^="/partners?mode=personal&org="]').getAttribute('href')
  await mount(readerPath)
  assert(!btn('Members'))
  await mount(myRequest)
  await click('Withdraw application')
  await click('Confirm withdrawal')
  has('Withdrawn')
  actor = 'owner'
  const pilot = '/access?mode=sample&org=harbor'
  await mount(pilot)
  await click('Open registration')
  await click('Simulate connection')
  has('Connection check passed')
  await mount(pilot + '&as=contributor')
  await check()
  await click('Submit request')
  has('Pending')
  await mount(pilot)
  await set('Decision note', 'Ready for the sample contribution.')
  await click('Approve request')
  await mount(pilot + '&as=contributor')
  await check()
  await click('Submit outline')
  await click('Simulate account check')
  has('Test checks passed')
  await mount(pilot)
  await set('Outline feedback', 'Clarify the time window.')
  await click('Request changes')
  await mount(pilot + '&as=contributor')
  has('Clarify the time window.')
  await set('Redacted summary', 'The overlap lasted 20 minutes and caused a duplicate count.')
  await check()
  await click('Resubmit outline')
  await mount(pilot)
  await set('Outline feedback', 'Redacted outline accepted.')
  await click('Accept outline')
  has('Accepted')
  await mount(pilot + '&as=contributor')
  has('Contribute a case')
  await click('Preview shared fields')
  has('Review before sharing')
  await click('Back to editing')
  await set('Case title', 'Shift handoff and duplicated pallets')
  await click('Preview shared fields')
  await check()
  await click('Submit case for review')
  has('Awaiting assignment')
  await mount(pilot)
  const caseLink11 = one('a[href*="&case=contrib-"]').getAttribute('href')
  await mount(caseLink11)
  assert.match(field('Case revision').value, /^contrib-/)
  await mount(pilot)
  await click('Revoke access')
  await click('Confirm revocation')
  has('Revoked')
  await click('Run contribution demo')
  has('Sam earned one $25 test royalty')
  const demo11 = '/access?mode=sample&org=contribution-demo&as=contributor'
  await mount(demo11)
  has('Royalty statement')
  has('License issued')
  has('Ready')
  assert(!text(document.body).includes('JN-401'))
  await mount('/revenue?mode=sample&org=contribution-demo')
  await click('Royalties')
  has('Contributor · Sam Green')
  await click('Simulate distribution')
  await click('Confirm test distribution')
  await mount(demo11)
  has('Distributed')
  await click('Retire contribution')
  await click('Confirm retirement')
  has('Retired contribution')
  has('Distributed')
  await mount('/launch?mode=sample')
  has('Catch a payment issue')
  await click('Start pilot drill')
  has('Transfer needs review')
  has('Test transfer needs reconciliation')
  await click('Run reconciliation')
  has('Sample checks passed')
  has('2 checked · 0 failed')
  await click('Check sample connection')
  has('Sample connection checked')
  await click('Simulate a failed check')
  has('Transfer needs review')
  await click('Run reconciliation')
  await check()
  has('Automatic checks enabled')
  await mount('/launch?mode=sample&org=pilot-drill')
  assert(field('Automatic checks').checked)
  has('Sample checks passed')
  await check()
  has('Automatic checks stopped')
  await mount('/access?mode=sample&org=pilot-drill')
  await click('Create named link')
  has('Named links only')
  await click('Cancel named link')
  await click('Confirm cancellation')
  has('Named link cancelled')
  await click('Create named link')
  await mount('/access?mode=sample&org=pilot-drill&as=customer')
  has('Your customer link works once')
  await check()
  await click('Submit request')
  has('Pending')
  await mount('/launch?mode=sample&org=pilot-drill')
  has('Controlled access needs attention')
  await mount('/launch?mode=personal')
  assert(!text(document.body).includes('Cedar Supply'))
  const plans13 = '/plans?mode=sample'
  const sales13 = plans13 + '&desk=owner'
  await mount(plans13)
  has('What would your best technician')
  await click('Reveal the specialist’s clue')
  has('Both lines used the same carton lot')
  await click('Review the ticket')
  await click(/^Team.*900/)
  await check()
  await click('Save Team plan')
  has('Tell us about your team')
  await check()
  await click('Submit request')
  has('Sent for review')
  await mount(sales13)
  await set('Review decision', 'revise')
  await set('Feedback for the buyer', 'Include the lot number comparison.')
  await click('Request changes')
  await mount(plans13)
  has('Include the lot number comparison.')
  await set('What do you want to learn', 'Compare redacted lots on the two lines.')
  await check()
  await click('Resubmit request')
  await mount(sales13)
  await check()
  await click('Approve and create invoice')
  has('Return as customer')
  await mount(plans13)
  await check()
  await click('Simulate payment')
  has('Monthly test renewal is enabled.')
  await click('Stop test renewal')
  await click('Confirm stop')
  has('Renewal stopped.')
  await mount(sales13)
  has('100%')
  await click('Export summary')
  const summary13 = await read('Webume-conversions.csv')
  assert(
    summary13.includes('Referral') &&
      summary13.includes('900') &&
      !summary13.includes('@') &&
      !summary13.includes('Lantern'),
  )
  await mount(plans13 + '&buyer=retail')
  await check()
  await click('Save Pilot plan')
  await click('Withdraw request')
  await click('Confirm withdrawal')
  has('Choose your plan')
  await mount('/plans?withdrawn=1')
  assert(!document.body.textContent.includes('Your request was withdrawn'))
  await set('Studio name shown to buyers', 'Sample service studio')
  await click('Create private link')
  assert.match(field('Direct link').value, /plans#offer=/)
  await click('Close link')
  await click('Confirm closure')
  has('Link closed.')
  actor = 'activation-test'
  const start14 = '/activate?mode=sample'
  await mount(start14)
  await click('Start retail walkthrough')
  has('Willow Retail')
  const saved14 = w.location.pathname + w.location.search
  assert.match(saved14, /mode=sample&org=/)
  assert.match(field('Case revision').textContent, /Reducing inventory variance/)
  assert(!text(document.body).includes('Catching a carton'))
  await check()
  await click('Request expert review')
  await click('Switch to reviewer')
  has('Count reconciliation R-17')
  await check()
  await click('Record review')
  await click('Switch to owner')
  has('Set the license terms')
  await check()
  await click('Activate license')
  await click('Switch to reader')
  assert.equal(field('Exact model or process').value, 'Cycle count')
  assert(!text(document.body).includes('Transfers appeared twice'))
  await set('Opening observations', 'No relevant observations')
  await check()
  await click('Lock baseline and match')
  has('No use consumed')
  has('5 of 5')
  await check()
  await click('Lock baseline and match')
  has('Transfers appeared twice near midnight')
  await mount(w.location.pathname + w.location.search)
  has('Revisit the answer')
  has('4 of 5')
  await click('Lock assisted answer')
  assert(!text(document.body).includes('Transfers appeared twice near midnight'))
  await click('Switch to reviewer')
  has('Fictional closed record')
  await check()
  await click('Record outcome')
  await click('Switch to owner')
  has('Correct with a material clue')
  has('No comparison')
  await check()
  await click('Share pilot report')
  await click('Switch to reader')
  await click('Open pilot report')
  await click('Acknowledge report')
  has('Report acknowledged')
  await mount(saved14)
  has('Report acknowledged')
  await mount(start14)
  has('Continue Willow Retail')
  assert(!btn('Start retail walkthrough'))
  await mount(sales13)
  await click('Export summary')
  const conversions = await read('Webume-conversions.csv')
  assert.match(conversions, /Reviewed.*Confirmed/)
  assert(
    !conversions.includes('Willow') && !conversions.includes('Alex') && !conversions.includes('@'),
  )
  await mount('/activate?mode=personal')
  assert(!btn('Start retail walkthrough'))
  actor = 'retention-owner'
  const rt15 = '/retention?mode=sample'
  await mount(rt15)
  await click('Start retention sample')
  has('Bayline Packaging')
  has('Discuss the next pilot')
  has('2 of 3')
  await click('Plan follow-up')
  await set('Private note', 'PRIVATE CARE 15')
  await click('Save follow-up')
  has('Due today')
  await mount(rt15)
  has('PRIVATE CARE 15')
  await click('Edit date or note')
  await set('Follow-up date', new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10))
  await set('Private note', 'PRIVATE CARE 15 updated')
  await click('Save changes')
  has('Scheduled')
  await click('Record outcome')
  await set('Outcome', 'Interested in another term')
  await set('Outcome note', 'Review of options requested.')
  await click('Save outcome')
  has('Interest recorded')
  has('All follow-ups are closed')
  await click('Outcomes')
  has('No paired timing yet')
  await click('Term history')
  has('1 eligible')
  await click('Export all customers')
  const csv15 = await read('Webume-retention.csv')
  assert(csv15.includes('Pilot') && !/@|PRIVATE CARE|Bayline|Review of options/.test(csv15))
  await click('Follow-ups')
  await press(one('details.rt-history summary'))
  await click('Reopen')
  await click('Reopen task')
  has('PRIVATE CARE 15 updated')
  assert(!text(document.body).includes('Interest recorded'))
  await click('Add follow-up')
  await click('Cancel')
  await click('Add follow-up')
  await set('Purpose', 'Setup support')
  await click('Save follow-up')
  has('Setup support')
  await set('Find a customer', 'other')
  has('No matching customers')
  await click('Show all customers')
  await click(/^Repeat customers/)
  has('No matching customers')
  await click(/^Due or waiting/)
  has('Bayline Packaging')
  await click(/^Ending in 7 days/)
  has('Bayline Packaging')
  await click('Refresh retention')
  has('Setup support')
  await mount('/retention?mode=personal')
  has('Bring your first customer here')
  assert(!text(document.body).includes('PRIVATE CARE'))
  actor = 'renewals-owner'
  const renew16 = '/renewals?mode=sample'
  await mount(renew16)
  await click('Start renewal walkthrough')
  has('Juniper Cartons')
  has('2 of 3')
  await click('Save proposal')
  assert(!btn('Review as customer'))
  await check()
  await click('Save proposal')
  has('Awaiting approval')
  assert(!btn('Approve proposal'))
  await click('Review as customer')
  assert(!text(document.body).includes('lee@example.org'))
  await check()
  await click('Approve proposal')
  has('Approved')
  const buyerPath = w.location.pathname + w.location.search
  await mount(buyerPath)
  await click('Create test invoice')
  has('Invoiced')
  has('$500')
  await click('Return to owner')
  assert(!btn('Simulate renewal payment'))
  await click('Review as customer')
  await check()
  await click('Simulate renewal payment')
  has('5 of 5 matches left')
  has('Continue to reader desk')
  await mount(buyerPath)
  has('Continue to reader desk')
  assert(!btn('Simulate renewal payment'))
  await click('Return to owner')
  has('2Paid terms')
  await press(one('.rn-history summary'))
  has('Pilot · Active')
  await mount('/retention?mode=sample')
  await click(/^Repeat customers/)
  has('Juniper Cartons')
  has('Review renewal')
  await mount('/renewals?mode=personal')
  has('Review your next term')
  assert(!text(document.body).includes('Juniper'))
  actor = 'executive-owner'
  const dashboard17 = '/executive?mode=sample'
  await mount('/?mode=sample')
  assert(one('a[href="/executive?mode=sample"]'))
  await mount(dashboard17)
  has('Executive Command Center')
  await click('Add sample customers')
  has('$2,900')
  has('$2,400')
  has('Orchard Paper')
  has('Reconcile royalty transfer')
  assert(!btn('Add sample customers'))
  await click('Show all 5 actions')
  has('Guide the first match')
  await click('Show fewer actions')
  const recovery = one('a.ex-alert').getAttribute('href')
  assert.equal(recovery, '/launch?mode=sample&org=pilot-drill')
  await click('7 days')
  assert.equal(text(one('.ex-total')), '$900')
  await press(all('.ex-bars button')[4])
  has('$900 · 1 payment')
  await click('90 days')
  assert.equal(text(one('.ex-total')), '$2,900')
  await click('30 days')
  assert.equal(text(one('.ex-total')), '$2,400')
  await set('Organization filter', 'Repeat customers')
  assert.equal(all('.ex-row').length, 1)
  await set('Search organizations', 'unknown')
  has('No organizations match')
  await click('Clear filters')
  await set('Search organizations', 'bayline')
  assert.equal(all('.ex-row').length, 1)
  const follow = one('.ex-row a[href^="/retention"]').getAttribute('href')
  assert.equal(follow, '/retention?mode=sample&org=retention-sample')
  await click('Export summary')
  const summary17 = await read('Webume-executive-sample-30d.csv')
  assert(summary17.includes('2900.00') && summary17.includes('2400.00'))
  assert(!/Orchard|Bayline|Cedar|Willow|example.org|pilot-drill|WU-/.test(summary17))
  await click('Refresh dashboard')
  has('Showing 1 of 4')
  const finance17 = one('.ex-indicators a').getAttribute('href')
  await mount(finance17)
  has('Export financial report')
  has('$2,900')
  await mount(follow)
  has('Bayline Packaging')
  await mount(recovery)
  has('Cedar Supply')
  has('Transfer needs review')
  await click('Run reconciliation')
  has('Payments and transfer records agree')
  await mount(dashboard17)
  assert(!text(document.body).includes('Reconcile royalty transfer'))
  has('$2,775 before other costs')
  assert(!btn('Add sample customers'))
  await mount('/executive?mode=personal')
  has('Start with a customer')
  assert(!btn('Add sample customers'))
  assert(!text(document.body).includes('Bayline'))
  actor = 'beta-owner'
  const betaPage = '/beta?mode=sample'
  await mount('/?mode=sample')
  assert(one('a[href="/beta?mode=sample"]'))
  await mount(betaPage)
  await click(/^Team.*900/)
  await click('Start beta walkthrough')
  has('Magnolia Packaging')
  has('Matching locked')
  assert(!btn('Enable matching'))
  await click('Mark notices as read')
  await click('Refresh beta')
  has('0 unread')
  for (const role of ['reader', 'reviewer']) {
    await click('Open ' + role + ' invitation')
    assert.equal(text(one('select[aria-label="Beta team"]')), 'Magnolia Packaging · ' + role)
    has('Review your invitation')
    assert(!btn('Remove member'))
    await click('Accept ' + role + ' invitation')
    has('Review your invitation')
    await check()
    await click('Accept ' + role + ' invitation')
    has('Invitation accepted')
    await click('Return to beta owner')
  }
  await click('Simulate case approval')
  await click('Simulate test payment')
  has('6 of 6 passed')
  has('Team · $900')
  await click('Enable matching')
  has('Matching open')
  await click('View as reader')
  has('Ready to compare')
  const reader18 = one('a[href^="/partners?"]').getAttribute('href')
  await mount(reader18)
  has('Private beta · Matching open')
  await mount(betaPage)
  await click('Suspend matching')
  await click('Confirm suspension')
  await mount(reader18)
  has('New matches are locked')
  await mount(betaPage)
  await click('Remove member')
  await click('Confirm removal')
  assert(!btn('View as reader'))
  assert(!btn('Enable matching'))
  await mount('/beta?mode=personal')
  assert(!text(document.body).includes('Magnolia'))
  await fill({
    'Team name': 'Bay Test Team',
    'Case scope': 'Atlas 40',
    'Reader email': 'bay-reader@example.org',
    'Reviewer email': 'bay-reviewer@example.org',
  })
  await click('Save beta team')
  has('Bay Test Team')
  has('Sandbox configuration')
  assert(!btn('View as reader'))
  await click('New team')
  await click('Cancel')
  await mount('/beta?mode=personal')
  has('Bay Test Team')
  actor = 'bay-reader'
  await mount('/beta?mode=personal')
  has('Review your invitation')
  assert(!text(document.body).includes('bay-reviewer@example.org'))
  await check()
  await click('Accept reader invitation')
  await mount('/beta?mode=personal')
  has('Membership confirmed')
  assert(!text(document.body).includes('Sandbox configuration'))
  actor = 'rollout-owner'
  await mount('/?mode=sample')
  assert(one('a[href="/rollout?mode=sample"]'))
  await mount('/rollout?mode=sample')
  await click('Start rollout rehearsal')
  has('Meridian Packaging')
  assert(!btn('Simulate reader email'))
  await click('Release reader invitation')
  await click('Simulate reader failure')
  has('Delivery unconfirmed')
  await click('Retry reader email')
  has('Simulated email · Accepted')
  await click('Simulate reader delivery')
  await click('Refresh rollout')
  has('Simulated email · Delivered')
  assert(!btn('Retry reader email'))
  await click('Release reviewer invitation')
  await click('Hold reviewer invitation')
  await click('Confirm hold')
  assert(!btn('Simulate reviewer email'))
  await click('Release reviewer invitation')
  await click('Simulate payment checks')
  has('Last check')
  assert(!btn('Enable matching'))
  const asReader = all('a')
    .find((a) => text(a) === 'View as reader')
    .getAttribute('href')
  await mount(asReader)
  await check()
  await click('Accept reader invitation')
  has('Membership confirmed')
  await mount('/rollout?mode=sample')
  has('Joined')
  await mount('/rollout?mode=personal')
  await fill({
    'Team name': 'Granite Team',
    'Case scope': 'Atlas 40',
    'Reader email': 'roll-reader@example.org',
    'Reviewer email': 'roll-reviewer@example.org',
  })
  await click('Save held invitations')
  has('Two invitations saved on hold')
  has('Read-only settings missing')
  const customerLink = one('input[aria-label="Customer sign-in link"]').value
  assert(customerLink.includes('/welcome?org=') && !customerLink.includes('example.org'))
  const management = w.location.pathname + w.location.search
  actor = 'roll-reader'
  await mount('/beta?mode=personal')
  assert(!text(document.body).includes('Granite Team'))
  actor = 'rollout-owner'
  await mount(management)
  await click('Release reader invitation')
  assert(!btn('Review reader email'))
  actor = 'roll-reader'
  await mount('/beta?mode=personal')
  has('Granite Team')
  assert(!text(document.body).includes('roll-reviewer@example.org'))
  assert(!btn('Release reviewer invitation'))
  await check()
  await click('Accept reader invitation')
  assert(!btn('Prepare test checkout'))
  actor = 'rollout-owner'
  await mount(management)
  assert(!btn('Hold reader invitation'))
  has('Release reviewer invitation')
  await mount('/commerce?mode=personal')
  has('Granite Team')
  has('Commercial approval')
  assert(!btn('Authorize Pilot checkout'))
  actor = 'phase20'
  await mount('/commerce?mode=personal')
  has('Start with a named buyer')
  await mount('/commerce?mode=sample')
  await click('Start payment rehearsal')
  has('Juniper Paper')
  await click('Simulate sender verification')
  has('Simulated domain verified')
  await click('Open sample checkout')
  has('Awaiting payment')
  await click('Simulate confirmed payment')
  await click('Enable matching')
  has('Matching open')
  await click('Simulate failed check')
  has('Matching locked')
  await click('Run sample reconciliation')
  has('Matching open')
  await click('Simulate dispute')
  has('Matching locked')
  await click('Resolve sample dispute')
  await click('Full refund')
  await click('Confirm sample $500 refund')
  has('Refund pending')
  await click('Confirm sample refund')
  await click('Refresh payments')
  has('Refunded $500')
  has('Net $0')
  has('Matching locked')
  await click('Try another plan')
  await click('Start payment rehearsal')
  has('Elm Paper')
  await click('Open sample checkout')
  await click('Simulate confirmed payment')
  assert(!btn('Full refund'))
  await click('Stop renewal')
  await click('Stop at term end')
  has('Renewal stopped')
  assert(btn('Full refund'))
  await mount('/commerce?mode=personal')
  has('Start with a named buyer')
  actor = 'acquisition-tour'
  await mount('/discover?mode=sample')
  has('Keep what your best people')
  await click('Try a case')
  await click('A carton went missing')
  has('same transfer number')
  await click('A transfer was recorded twice')
  has('The clue changed your answer')
  await click('Try the other case')
  await click('The carton stock changed')
  await click(/^The carton stock changed/)
  has('Your first instinct held up')
  await click('Compare plans')
  await click(/^Team.*900/)
  await check()
  await click('Save Team plan')
  has('Tell us about your team')
  await check()
  await click('Submit request')
  has('Sent for review')
  await mount('/plans?mode=sample&desk=owner')
  has('Packaging case completed')
  await check()
  await click('Approve and prepare team')
  has('Open payment rehearsal')
  const pay21 = all('a')
    .find((x) => text(x) === 'Open payment rehearsal')
    .getAttribute('href')
  await mount(pay21)
  has('Oak & Pine Packaging')
  await click('Open sample checkout')
  await click('Simulate confirmed payment')
  await click('Enable matching')
  await mount('/discover?mode=sample')
  has('You can now compare a closed case')
  await mount('/plans?mode=sample&desk=owner')
  has('Matching open')
  await click('Export onboarding')
  const results21 = await read('Webume-onboarding.csv')
  assert(
    results21.includes('Packaging') &&
      results21.includes('900') &&
      !results21.includes('@') &&
      !results21.includes('Oak & Pine'),
  )
  actor = 'acquisition-host'
  await mount('/plans')
  has('Launch settings')
  await click('Create a demo link')
  assert.equal(document.activeElement, field('Studio name shown to buyers'))
  await set('Studio name shown to buyers', 'Rivers & Company')
  await click('Create private link')
  const link21 = field('Direct demo link').value
  assert(link21.includes('/discover#offer='))
  actor = 'acquisition-buyer'
  await mount(link21)
  has('Rivers & Company')
  await check()
  await click('Save Pilot plan')
  const saved21 = w.location.pathname + w.location.search
  assert(saved21.startsWith('/discover?request='))
  await mount(saved21)
  await set('Your name', 'Rae Lee')
  await click('Replay demo')
  await click('A carton went missing')
  await click('A transfer was recorded twice')
  await click('Return to request')
  assert.equal(field('Your name').value, 'Rae Lee')
  assert(!btn('Save Pilot plan'))
  await fill({
    'Your name': 'Rae Lee',
    Organization: 'City Store',
    'Process or equipment': 'Cycle count',
    'What do you want to learn': 'Understand the count difference at handoff.',
  })
  await check()
  await click('Submit request')
  await mount(saved21)
  has('Sent for review')
  actor = 'acquisition-host'
  await mount('/plans')
  await set('Independent reviewer email', 'acq-review@example.org')
  await check()
  await click('Approve and prepare team')
  has('Invitations on hold')
  const rollout21 = all('a')
    .find((x) => text(x) === 'Customer rollout')
    .getAttribute('href')
  actor = 'acquisition-buyer'
  await mount(saved21)
  has('The owner will release your invitation')
  assert(!all('a').some((x) => text(x) === 'Review reader invitation'))
  actor = 'acquisition-host'
  await mount(rollout21)
  await click('Release reader invitation')
  actor = 'acquisition-buyer'
  await mount(saved21)
  await mount(
    all('a')
      .find((x) => text(x) === 'Review reader invitation')
      .getAttribute('href'),
  )
  await check()
  await click('Accept reader invitation')
  await mount(saved21)
  has('The owner is checking the reviewer')
  assert(!btn('Prepare test checkout'))
  actor = 'profile-owner'
  await mount('/?mode=sample')
  assert(one('a[href="/employer?mode=sample"]'))
  await mount('/employer?mode=sample')
  has('Sample preview')
  assert(!btn('Share profile'))
  await click('Newest first')
  assert.match(text(one('.cg-timeline>li')), /Northline Systems/)
  await click(/Team development/)
  assert.equal(all('.cg-timeline>li').length, 2)
  await click('Show all roles')
  await click('What results are listed?')
  has('12 sites')
  await click('View Operations Director')
  assert.equal(document.activeElement.id, 'cg-job-0')
  await click('Clear question')
  await set('Career question', 'Kubernetes')
  await click('Ask question')
  has('No clear match')
  await set('Career question', 'Where did they coach?')
  await click('Ask question')
  assert.match(text(one('.cg-answer')), /Taught new technicians/)
  await click('View Service Lead')
  assert.equal(document.activeElement.id, 'cg-job-2')
  assert.equal(one('#cg-job-2-details').hidden, false)
  await click(/1996.*Service Lead/)
  assert.equal(one('#cg-job-2-details').hidden, true)
  await click('When was that?')
  assert.match(text(one('.cg-answer')), /1996.*2006/)
  await click('What came next?')
  assert.match(text(one('.cg-answer')), /Regional Manager/)
  await click('What was the scale?')
  assert.match(text(one('.cg-answer')), /8 stores/)
  assert.doesNotMatch(text(one('.cg-answer')), /12 sites|18 technicians/)
  assert.ok(one('.cc-past'))
  await click('Clear question')
  assert(!one('.cg-answer') && !one('.cc-past'))
  await click('Walk me through their career.')
  assert.match(text(one('.cg-answer')), /Northline Systems.*Cedar Retail Group.*Meridian Packaging/)
  await click('Tell me about Northline Systems.')
  assert.match(text(one('.cg-answer')), /Taught new technicians/)
  await click('Customize')
  await press(field('Enable AI career concierge'))
  await click('Preview selection')
  assert(!field('Career question') && !one('aside'))
  await click('Customize')
  await press(field('Enable AI career concierge'))
  await click('Preview selection')
  assert(field('Career question'))
  assert(!one('.cg-answer'))
  await mount('/employer?mode=personal')
  has('Start with a role')
  assert(btn('Share profile').disabled)
  const seeded22 = await request('/api/studio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'studio' },
    body: JSON.stringify({
      mode: 'personal',
      version: 0,
      cmd: {
        type: 'import',
        data: {
          name: 'Alex Sample',
          title: 'Field lead',
          location: 'Hidden location',
          summary: 'Confidential report',
          skills: ['Operations'],
        },
        chapters: ['First', 'Second'].map((role, i) => ({
          role,
          company: 'Company ' + i,
          startDate: '200' + i,
          endDate: '201' + i,
          description: 'Operations at location ' + i,
          metrics: [],
          responsibilities: [],
        })),
      },
    }),
  })
  assert.equal(seeded22.status, 200)
  await mount('/employer?mode=personal')
  await click('Customize')
  await press(field('Summary'))
  await press(field('Second'))
  await click('Preview selection')
  has('Company 0')
  assert.doesNotMatch(text(document.body), /Confidential report|Company 1|Hidden location/)
  await click('Preview entrance')
  has('This preview uses your selection')
  assert(!text(document.body).includes('Alex Sample'))
  await click('Open profile')
  has('Alex Sample')
  assert.doesNotMatch(text(document.body), /Confidential report|Company 1|Hidden location/)
  await click('Close profile')
  await click('Back to preview')
  await click('Share profile')
  await set('Employer email', 'profile-viewer@example.org')
  assert.equal(field('Profile URL name').value, 'alex-sample')
  await set('Profile URL name', 'operations-lead')
  await set('Link lifetime', '7')
  assert(btn('Create private link').disabled)
  assert.equal(field('Offer optional activity sharing').checked, false)
  await press(field('I reviewed the preview'))
  await click('Create private link')
  has('Link created')
  await click('Copy link')
  has('copy it manually')
  const shared22 = field('Link for').value
  assert.match(shared22, /\/p\/operations-lead-[a-f0-9]{16}$/)
  await close()
  await mount('/employer?mode=personal')
  await click('Share profile')
  has('Active links · 1')
  await click('Refresh links')
  has('Active links refreshed.')
  assert.equal(field('Link for').value, shared22)
  actor = 'third-visitor'
  await mount('/p')
  await set('Invitation link', 'https://other.example.org/p/operations-lead-1234567890abcde0')
  await click('Continue')
  has('Use a complete /p/ link')
  await set('Invitation link', shared22)
  assert.equal(one('form').action, shared22)
  await mount(shared22)
  assert(!text(document.body).includes('Alex Sample'))
  await click('Open profile')
  has('This link is unavailable')
  assert(!text(document.body).includes('Alex Sample'))
  actor = 'profile-viewer'
  await mount(shared22)
  assert(!text(document.body).includes('Alex Sample'))
  await click('Open profile')
  has('Alex Sample')
  has('Company 0')
  assert(!btn('Share profile') && !btn('Customize'))
  assert(!btn('Share this visit') && !btn('Employer insights'))
  assert.doesNotMatch(
    text(document.body),
    /Confidential report|Company 1|Hidden location|example.org/,
  )
  const transport23 = globalThis.fetch,
    checks23 = []
  globalThis.fetch = async (path, options) => {
    checks23.push(JSON.parse(options.body))
    return transport23(path, options)
  }
  await set('Career question', 'Walk me through their career.')
  await click('Ask question')
  assert.match(text(one('.cg-answer')), /Company 0/)
  await set('Career question', 'Tell me about Company 1')
  await click('Ask question')
  assert.match(text(one('.cg-answer')), /No clear match/)
  assert.doesNotMatch(text(one('.cg-answer .cg-quote')), /location 1|Confidential report/)
  assert.deepEqual(
    checks23,
    Array(2).fill({ action: 'check', path: new URL(shared22).pathname.slice(3) }),
  )
  globalThis.fetch = transport23
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
  document.dispatchEvent(new w.Event('visibilitychange'))
  await pause(50)
  assert.doesNotMatch(text(document.body), /Alex Sample|Company 0|Walk me through their career/)
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  document.dispatchEvent(new w.Event('visibilitychange'))
  await settle()
  has('Alex Sample')
  assert(!one('.cg-answer'))
  await click('Close profile')
  assert.doesNotMatch(text(document.body), /Alex Sample|Company 0|Walk me through their career/)
  await click('Open profile')
  assert(!one('.cg-answer'))
  await mount('/employer?view=shared')
  has('Use the complete link')
  actor = 'profile-owner'
  await mount('/employer?mode=personal')
  await click('Share profile')
  await click('Revoke')
  await click('Cancel')
  await click('Revoke')
  await click('Confirm revoke')
  has('Link revoked')
  has('Active links · 0')
  actor = 'profile-viewer'
  await mount(shared22)
  await click('Open profile')
  has('This link is unavailable')
  // Keep the recipient's page open while the owner revokes a second link.
  actor = 'profile-owner'
  await mount('/employer?mode=personal')
  await click('Share profile')
  await set('Employer email', 'profile-viewer@example.org')
  await press(field('I reviewed the preview'))
  await click('Create private link')
  const link23 = field('Link for').value
  const desk24 = await (
    await request('/api/employer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'employer' },
      body: JSON.stringify({ action: 'desk', mode: 'personal' }),
    })
  ).json()
  const rawToken = desk24.links[0].token
  assert(!link23.includes(rawToken))
  actor = 'profile-viewer'
  await mount(link23)
  await click('Open profile')
  await click('Walk me through their career.')
  has('Company 1')
  actor = 'profile-owner'
  const revoke23 = await request('/api/employer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'employer' },
    body: JSON.stringify({ action: 'revoke', token: rawToken }),
  })
  assert.equal(revoke23.status, 200)
  actor = 'profile-viewer'
  await set('Career question', 'What changed?')
  await click('Ask question')
  has('Access could not be verified')
  assert.doesNotMatch(text(document.body), /Company 0|Company 1|Alex Sample|What changed/)
  assert(!field('Career question'))
  actor = 'profile-owner'
  await mount('/employer?mode=personal')
  await click('Share profile')
  await set('Employer email', 'other@example.org')
  await press(field('I reviewed the preview'))
  const revision24 = await (await request('/api/studio?mode=personal')).json()
  const concurrent24 = await request('/api/studio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'studio' },
    body: JSON.stringify({
      mode: 'personal',
      version: revision24.version,
      cmd: {
        type: 'profile',
        data: { ...revision24.data.profile, name: 'Updated in another tab' },
      },
    }),
  })
  assert.equal(concurrent24.status, 200)
  await click('Refresh links')
  has('Reload to review it before sharing')
  assert(!btn('Create private link'))
  assert(!text(document.body).includes('Updated in another tab'))
  await close()
  await click('Share profile')
  has('Reload to review it before sharing')
  assert(!btn('Create private link'))
  await mount('/employer?mode=personal')
  has('Updated in another tab')
  await click('Share profile')
  assert(btn('Create private link').disabled)
  await close()
  await click('Employer insights')
  has('No invitations with activity sharing')
  await click('Return to profile')
  await click('Share profile')
  await set('Employer email', 'profile-viewer@example.org')
  await press(field('I reviewed the preview'))
  await press(field('Offer optional activity sharing'))
  assert(btn('Create private link').disabled)
  await press(field('I reviewed the preview'))
  await click('Create private link')
  const link25 = field('Link for').value
  const handle25 = new URL(link25).pathname.slice(3)
  await close()
  await mount(link25)
  await click('Open profile')
  assert(!btn('Share this visit'))
  actor = 'profile-viewer'
  await mount(link25)
  await click('Open profile')
  await click('Keep private')
  await click(/Operations 2/)
  assert(!btn('Share this visit'))
  actor = 'profile-owner'
  await mount('/employer?mode=personal&insights=1')
  has('No shared visits yet')
  actor = 'profile-viewer'
  await mount(link25)
  await click('Open profile')
  await click('Share this visit')
  has('Sharing this visit')
  await click(/Operations 2/)
  await click('All roles')
  await click(/Operations 2/)
  await click(/2000.*First/)
  await click(/2000.*First/)
  await click(/2000.*First/)
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
  document.dispatchEvent(new w.Event('visibilitychange'))
  await pause(50)
  assert(!btn('Stop and erase'))
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  document.dispatchEvent(new w.Event('visibilitychange'))
  await settle()
  assert(btn('Share this visit'))
  assert(!btn('Stop and erase'))
  actor = 'profile-owner'
  await mount('/employer?mode=personal&insights=1')
  await click('Refresh insights')
  has('Insights refreshed.')
  await set('Invitation filter', handle25)
  assert.deepEqual(all('.ia-summary dd').map(text), ['1', '1', '1 of 1'])
  assert.equal(all('.ia-rank li').length, 2)
  assert.match(text(one('.ia-rank')), /First · Company 0/)
  assert.equal(one('.ia-week ol').children.length, 7)
  assert.doesNotMatch(text(document.body), /Confidential report|Hidden location/)
  actor = 'profile-viewer'
  await mount(link25)
  await click('Open profile')
  await click('Share this visit')
  await click('Stop and erase')
  await click('Cancel')
  await click('Stop and erase')
  await click('Erase activity')
  has('Shared activity erased')
  has('Company 0')
  actor = 'profile-owner'
  await mount('/employer?mode=personal&insights=1')
  has('No shared visits yet')
  await set('Invitation filter', handle25)
  await click('Turn off and erase activity')
  await click('Cancel')
  await click('Turn off and erase activity')
  await click('Confirm and erase')
  has('Activity erased and sharing disabled')
  has('No invitations with activity sharing')
  actor = 'profile-viewer'
  await mount(link25)
  await click('Open profile')
  has('Company 0')
  assert(!btn('Share this visit'))
  actor = 'profile-owner'
  await mount('/employer?mode=sample')
  await click('Employer insights')
  has('Illustrative data')
  assert.equal(text(one('.ia-summary dd')), '12')
  await set('Invitation filter', 'sample-2')
  assert.equal(text(one('.ia-summary dd')), '4')
  assert(!btn('Turn off and erase activity'))
  await click('Back to profile')
  has('Sample preview')
  // Device-only paths. No physical microphone or model service is used.
  let speech23,
    cancel23 = 0
  w.SpeechRecognition = class {
    static async available() {
      return 'available'
    }
    processLocally = false
    start() {
      w.SpeechRecognition.instance = this
    }
    abort() {}
  }
  w.speechSynthesis = {
    getVoices: () => [{ lang: 'en-US', localService: true }],
    speak(s) {
      speech23 = s
    },
    cancel() {
      cancel23++
    },
  }
  globalThis.SpeechSynthesisUtterance = class {
    constructor(t) {
      this.text = t
    }
  }
  w.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({ prompt: async () => JSON.stringify({ index: 0 }), destroy() {} }),
  }
  await mount('/employer?mode=sample')
  await click('Dictate')
  assert.equal(w.SpeechRecognition.instance.processLocally, true)
  has('Listening for one question')
  w.SpeechRecognition.instance.onresult({
    resultIndex: 0,
    results: [{ 0: { transcript: 'Who did they coach?' }, isFinal: true }],
  })
  await settle()
  assert.equal(field('Career question').value, 'Who did they coach?')
  assert(!one('.cg-answer'))
  await click('Ask question')
  await click('Read answer aloud')
  assert.match(speech23.text, /Taught new technicians/)
  await click('Stop reading')
  assert.equal(cancel23, 1)
  await set('Career question', 'Did they help recruits learn the ropes?')
  await click('Ask question')
  await click('Try the on-device language model')
  has('Your device found a possible match')
  await click('Read answer aloud')
  await mount('/employer?mode=sample')
  assert.equal(cancel23, 2)
  assert(!one('.cg-answer'))
  delete globalThis.SpeechSynthesisUtterance
  console.log(
    'Total labels',
    buttons.size,
    'successful writes',
    saves.filter(Boolean).length,
    'mutations',
    new Set(saves.filter(Boolean)).size,
  )
})
