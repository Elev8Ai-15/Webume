import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate } from './migrate.mjs'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Miniflare } from 'miniflare'
test('compiled Worker enforces the request boundary and persists a sample through D1', async (t) => {
  const base = resolve('dist/server')
  const modules = readdirSync(base, { recursive: true })
    .filter((p) => p.endsWith('.js'))
    .sort((a, b) => Number(b === 'index.js') - Number(a === 'index.js'))
    .map((p) => ({ type: 'ESModule', path: resolve(base, p) }))
  const mf = new Miniflare({
    modules,
    modulesRoot: base,
    d1Databases: ['DB'],
    compatibilityDate: '2026-05-15',
    compatibilityFlags: ['nodejs_compat'],
    cf: false,
    bindings: { WEBUME_STUDIO_ACCOUNTS: 'fixture@example.org,candidate@example.org' },
  })
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('DB')
  await migrate(db)
  const url = 'http://localhost/api/studio?mode=sample'
  const identity = {
    'oai-authenticated-user-id': 'local-actor',
    'oai-authenticated-user-email': 'fixture@example.org',
  }
  const api = (body, headers = {}, user = identity) =>
    mf.dispatchFetch('http://localhost/api/partners', {
      method: 'POST',
      headers: {
        ...user,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'partners',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  const mode = { mode: 'personal' }
  assert.equal((await api(mode, {}, {})).status, 401)
  assert.equal((await api(mode, { origin: 'https://other.example.org' })).status, 403)
  assert.equal((await api(mode, { 'X-Webume-Action': 'studio' })).status, 403)
  assert.equal((await api({ ...mode, as: 'expert' })).status, 400)
  assert.equal((await api({ ...mode, account: 'foreign' })).status, 400)
  const initial = await api(mode, { origin: 'http://localhost' })
  assert.equal(initial.status, 200)
  assert.equal(initial.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await initial.json()).list, [])
  const finance = async (args, user = identity, extra = {}) =>
    mf.dispatchFetch('http://localhost/api/revenue', {
      method: 'POST',
      headers: {
        ...user,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'revenue',
        ...extra,
      },
      body: JSON.stringify(args),
    })
  assert.equal((await finance(mode, {})).status, 401)
  assert.equal(
    (await finance(mode, identity, { origin: 'https://outside.example.org' })).status,
    403,
  )
  assert.equal((await finance(mode, identity, { 'X-Webume-Action': 'studio' })).status, 403)
  assert.equal((await finance({ ...mode, as: 'owner' })).status, 400)
  assert.equal((await finance({ ...mode, version: 0, cmd: { type: 'practice' } })).status, 400)
  assert.equal(
    (await finance({ ...mode, version: 88, cmd: { type: 'invoice', plan: 'pilot' } })).status,
    409,
  )
  const retention15 = async (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/retention', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'retention',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await retention15(mode, {})).status, 401)
  assert.equal(
    (await retention15(mode, identity, { origin: 'https://other.example.org' })).status,
    403,
  )
  assert.equal((await retention15(mode, identity, { 'X-Webume-Action': 'studio' })).status, 403)
  assert.equal((await retention15({ ...mode, as: 'owner' })).status, 400)
  assert.equal(
    (await retention15({ ...mode, version: 0, cmd: { type: 'demo', confirm: true } })).status,
    400,
  )
  assert.equal(
    (await retention15({ mode: 'sample', version: 87, cmd: { type: 'demo', confirm: true } }))
      .status,
    409,
  )
  const result15 = await retention15(mode)
  assert.equal(result15.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await result15.json()).teams, [])
  const renewal16 = async (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/renewals', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'renewals',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await renewal16(mode, {})).status, 401)
  assert.equal(
    (await renewal16(mode, identity, { origin: 'https://other.example.org' })).status,
    403,
  )
  assert.equal((await renewal16(mode, identity, { 'X-Webume-Action': 'retention' })).status, 403)
  assert.equal((await renewal16({ ...mode, as: 'buyer', org: 'retention-sample' })).status, 400)
  assert.equal((await renewal16({ ...mode, owner: 'foreign' })).status, 400)
  assert.equal(
    (await renewal16({ ...mode, version: 0, cmd: { type: 'demo', confirm: true } })).status,
    400,
  )
  assert.equal(
    (await renewal16({ mode: 'sample', version: 97, cmd: { type: 'demo', confirm: true } })).status,
    409,
  )
  const result16 = await renewal16(mode)
  assert.equal(result16.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await result16.json()).teams, [])
  const beta18 = (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/beta', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'beta',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await beta18(mode, {})).status, 401)
  assert.equal((await beta18(mode, identity, { origin: 'https://other.example.org' })).status, 403)
  assert.equal((await beta18(mode, identity, { 'X-Webume-Action': 'partners' })).status, 403)
  for (const extra of [
    { owner: 'other' },
    { org: crypto.randomUUID() },
    { as: crypto.randomUUID() },
    { cmd: { type: 'sampleBeta', plan: 'pilot', confirm: true }, version: 0 },
    { cmd: { type: 'setBeta', enabled: true, confirm: false } },
  ]) {
    assert.equal((await beta18({ ...mode, ...extra })).status, 400)
  }
  assert.equal(
    (
      await beta18({
        mode: 'sample',
        cmd: { type: 'sampleBeta', plan: 'team', confirm: true },
        version: 10,
      })
    ).status,
    409,
  )
  const org19 = crypto.randomUUID()
  const welcome = async (suffix, headers) => {
    const r = await mf.dispatchFetch('http://localhost/welcome?org=' + suffix, { headers })
    assert.equal(r.status, 200)
    return r.text()
  }
  const visitor = await welcome(org19, {})
  assert(visitor.includes('Sign in with ChatGPT'))
  assert(visitor.includes(encodeURIComponent('/welcome?org=' + org19)))
  const member19 = await welcome(org19, identity)
  assert(member19.includes('Review my invitation'))
  assert(member19.includes('/signout-with-chatgpt'))
  assert(!member19.includes('fixture@example.org'))
  assert(!(await welcome('%2F%2Foutside.example.org', {})).includes('return_to=%2F%2Foutside'))
  for (const cmd of [
    { type: 'sendInvite', member: org19, confirm: true, to: 'a@example.org' },
    { type: 'checkPrices', key: 'fixture' },
    { type: 'checkoutBeta', confirm: true, cents: 10 },
    { type: 'release', member: org19, confirm: false },
    {
      type: 'commercial',
      action: {
        kind: 'checkout',
        term: org19,
        confirm: true,
        cents: 50000,
        success_url: 'https://other.example.org',
      },
    },
    { type: 'commercial', action: { kind: 'refund', term: org19, confirm: false, cents: 50000 } },
    { type: 'commercial', action: { kind: 'reconcile', term: org19, paid: true } },
  ]) {
    assert.equal((await beta18({ ...mode, cmd, org: org19, version: 0 })).status, 400)
  }
  const result18 = await beta18(mode)
  assert.equal(result18.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await result18.json()).list, [])
  const exec17 = (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/executive', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'executive',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  const demo17 = { type: 'walkthrough', confirm: true }
  assert.equal((await exec17(mode, {})).status, 401)
  assert.equal(
    (await exec17(mode, identity, { origin: 'https://foreign.example.org' })).status,
    403,
  )
  assert.equal((await exec17(mode, identity, { 'X-Webume-Action': 'revenue' })).status, 403)
  for (const fields of [
    { owner: 'other' },
    { as: 'owner' },
    { org: 'other' },
    { cmd: { ...demo17, confirm: false } },
    { version: 0, cmd: demo17 },
  ]) {
    assert.equal((await exec17({ ...mode, ...fields })).status, 400)
  }
  assert.equal((await exec17({ mode: 'sample', version: 23, cmd: demo17 })).status, 409)
  const summary17 = await exec17(mode)
  assert.equal(summary17.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await summary17.json()).teams, [])
  const sales13 = async (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/sales', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'sales',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await sales13(mode, {})).status, 401)
  assert.equal((await sales13(mode, identity, { origin: 'https://other.example.org' })).status, 403)
  assert.equal((await sales13({ ...mode, buyer: 'retail' })).status, 400)
  assert.equal(
    (
      await sales13({
        ...mode,
        version: 0,
        cmd: { type: 'approve', id: crypto.randomUUID(), confirm: true },
      })
    ).status,
    400,
  )
  assert.equal(
    (await sales13({ mode: 'personal', version: 0, cmd: { type: 'startGuide', confirm: true } }))
      .status,
    400,
  )
  assert.equal(
    (await sales13({ mode: 'sample', version: 0, cmd: { type: 'startGuide', confirm: false } }))
      .status,
    400,
  )
  assert.equal((await sales13({ ...mode, buyer: 'tour' })).status, 400)
  assert.equal(
    (
      await sales13({
        mode: 'sample',
        buyer: 'tour',
        version: 0,
        cmd: { type: 'choose', plan: 'pilot', entry: 'retail', paid: true, confirm: true },
      })
    ).status,
    400,
  )
  const publicDemo = await mf.dispatchFetch('http://localhost/discover?mode=sample')
  assert.equal(publicDemo.status, 200)
  const marketing = await publicDemo.text()
  assert(marketing.includes('Keep what your best people'))
  assert(!marketing.includes('fixture@example.org'))
  const read13 = await sales13(mode)
  assert.equal(read13.headers.get('cache-control'), 'private, no-store')
  assert.equal((await read13.json()).view.metrics.saved, 0)
  const launch12 = async (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/launch', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'launch',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await launch12(mode, {})).status, 401)
  assert.equal(
    (await launch12(mode, identity, { origin: 'https://other.example.org' })).status,
    403,
  )
  assert.equal((await launch12({ ...mode, account: 'other' })).status, 400)
  assert.equal(
    (await launch12({ ...mode, cmd: { type: 'drill', confirm: true }, version: 0 })).status,
    400,
  )
  const status12 = await launch12(mode)
  assert.equal(status12.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await status12.json()).teams, [])
  const registration = async (body, who = identity, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/access', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'access',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await registration(mode, {})).status, 401)
  assert.equal(
    (await registration(mode, identity, { origin: 'https://other.example.org' })).status,
    403,
  )
  assert.equal((await registration(mode, identity, { 'X-Webume-Action': 'studio' })).status, 403)
  assert.equal((await registration({ ...mode, as: 'customer' })).status, 400)
  assert.equal((await registration({ ...mode, owner: 'foreign' })).status, 400)
  const access = await registration(mode)
  assert.equal(access.headers.get('cache-control'), 'private, no-store')
  assert.equal((await access.json()).sandbox, false)
  const ledger = await finance(mode)
  assert.equal(ledger.headers.get('cache-control'), 'private, no-store')
  assert.equal((await ledger.json()).provider.checkout, false)
  const employer = (body, headers = identity) =>
    mf.dispatchFetch('http://localhost/api/employer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'employer', ...headers },
      body: JSON.stringify(body),
    })
  const options = { action: 'desk', mode: 'sample' }
  assert.equal((await employer(options, {})).status, 401)
  assert.equal(
    (await employer(options, { ...identity, origin: 'https://outside.example.org' })).status,
    403,
  )
  assert.equal((await employer(options, { ...identity, 'X-Webume-Action': 'studio' })).status, 403)
  assert.equal((await employer({ ...options, space: 'other' })).status, 400)
  assert.equal((await employer({ ...options, token: 'a'.repeat(25000) })).status, 413)
  assert.equal((await employer({ action: 'open', token: crypto.randomUUID() })).status, 404)
  const checkGrant = { action: 'check', token: crypto.randomUUID() }
  assert.equal((await employer(checkGrant, {})).status, 401)
  assert.equal((await employer({ ...checkGrant, question: 'never send this' })).status, 400)
  assert.equal((await employer({ ...checkGrant, owner: 'foreign' })).status, 400)
  assert.equal((await employer(checkGrant)).status, 404)
  const demo = await employer(options)
  assert.equal(demo.status, 200)
  assert.equal(demo.headers.get('cache-control'), 'private, no-store')
  const projection = await demo.json()
  assert.equal(projection.source.chapters.length, 3)
  assert.doesNotMatch(
    JSON.stringify(projection),
    /midnight|"cases"|"tickets"|"credits"|"organizations"/,
  )
  const read = async () => mf.dispatchFetch(url, { headers: identity })
  assert.equal((await mf.dispatchFetch(url)).status, 401)
  const first = await read()
  assert.equal(first.status, 200)
  const x = await first.json()
  assert.equal(x.data.chapters.length, 3)
  assert.equal(x.version, 0)
  assert.equal(x.coach, false)
  const message = JSON.stringify({
    mode: 'sample',
    version: 0,
    cmd: { type: 'profile', data: { ...x.data.profile, name: 'Fixture author' } },
  })
  const write = async (body, headers) =>
    mf.dispatchFetch(url, {
      method: 'POST',
      headers: { ...identity, 'Content-Type': 'application/json', ...headers },
      body,
    })
  const good = { 'X-Webume-Action': 'studio' }
  assert.equal((await write(message, {})).status, 403)
  assert.equal((await write(message, { ...good, origin: 'https://elsewhere.example' })).status, 403)
  assert.equal((await write(message, { ...good, 'Content-Type': 'application/jsonx' })).status, 403)
  assert.equal((await write(message, { ...good, 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await write('{', good)).status, 400)
  assert.equal((await write(message, good)).status, 200)
  assert.equal((await write(message, good)).status, 409)
  const candidate = {
    'oai-authenticated-user-id': 'candidate',
    'oai-authenticated-user-email': 'candidate@example.org',
  }
  const viewer = {
    'oai-authenticated-user-id': 'viewer',
    'oai-authenticated-user-email': 'viewer@example.org',
  }
  const other = {
    'oai-authenticated-user-id': 'other',
    'oai-authenticated-user-email': 'other@example.org',
  }
  const createProfile = {
    mode: 'personal',
    version: 0,
    cmd: {
      type: 'import',
      data: { ...x.data.profile, name: 'Gateway fixture' },
      chapters: x.data.chapters,
    },
  }
  assert.equal((await write(JSON.stringify(createProfile), { ...good, ...candidate })).status, 200)
  const desk = await (await employer({ action: 'desk', mode: 'personal' }, candidate)).json()
  const selected = desk.source.chapters[2]
  const issued = await employer(
    {
      action: 'issue',
      version: desk.version,
      recipient: 'viewer@example.org',
      days: 7,
      consent: true,
      slug: 'my-career',
      insights: true,
      selection: {
        title: true,
        summary: false,
        skills: false,
        concierge: true,
        location: false,
        stories: [],
        roles: [selected.id],
      },
    },
    candidate,
  )
  assert.equal(issued.status, 200)
  const [link] = (await issued.json()).links
  assert.match(link.path, /^my-career-[a-f0-9]{16}$/)
  const visit = (path, headers) =>
    mf.dispatchFetch('http://localhost' + path, { headers, redirect: 'manual' })
  const entry = '/p/' + link.path
  const login = await (await visit(entry, {})).text()
  assert.match(login, /Sign in with ChatGPT/)
  assert(login.includes(encodeURIComponent(entry)))
  const invitation = await (await visit(entry, viewer)).text()
  assert.match(invitation, /Open profile/)
  assert.match(invitation, /Switch account/)
  for (const html of [invitation, login]) {
    assert.doesNotMatch(html, /Gateway fixture|example\.org|Share profile/)
    assert(!html.includes(link.token))
  }
  const open = { action: 'open', path: link.path }
  const verify = { action: 'check', path: link.path }
  const reader = (body, who = viewer, headers = {}) =>
    mf.dispatchFetch('http://localhost/api/reader', {
      method: 'POST',
      headers: {
        ...who,
        'Content-Type': 'application/json',
        'X-Webume-Action': 'reader',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  assert.equal((await reader(open, {})).status, 401)
  assert.equal((await reader(open, other)).status, 404)
  assert.equal((await reader(verify, other)).status, 404)
  assert.equal((await reader(open, viewer, { origin: 'https://outside.example.org' })).status, 403)
  assert.equal((await reader(open, viewer, { 'X-Webume-Action': 'employer' })).status, 403)
  for (const invalid of [
    { ...open, token: link.token },
    { ...open, recipient: 'other@example.org' },
    { ...verify, question: 'test' },
    { action: 'desk', mode: 'personal' },
    { action: 'revoke', token: link.token },
  ])
    assert.equal((await reader(invalid)).status, 400)
  assert.equal((await reader({ ...open, path: 'x'.repeat(300) })).status, 413)
  const profile = await reader(open)
  assert.equal(profile.status, 200)
  assert.equal(profile.headers.get('cache-control'), 'private, no-store')
  const details = await profile.json()
  assert.equal(details.copy.profile.name, 'Gateway fixture')
  assert.equal(details.copy.profile.summary, '')
  assert.equal(details.copy.profile.location, '')
  assert.deepEqual(details.copy.profile.skills, [])
  assert.equal(details.copy.chapters.length, 1)
  assert.equal(details.copy.chapters[0].role, selected.role)
  assert.doesNotMatch(
    JSON.stringify(details),
    /example\.org|"id"|"token"|"space"|"recipient"|"interviews"|"cases"/,
  )
  assert.deepEqual(await (await reader(verify)).json(), { active: true })
  const report25 = { action: 'insights' }
  const stop25 = { action: 'disableInsights', path: link.path, confirm: true }
  const opted = {
    action: 'begin',
    consent: true,
    path: link.path,
    epoch: details.activityEpoch,
    visit: crypto.randomUUID(),
  }
  const selection25 = {
    action: 'explore',
    kind: 'role',
    index: 0,
    path: link.path,
    epoch: details.activityEpoch,
    visit: opted.visit,
  }
  assert(details.activityEpoch)
  assert.equal((await reader(opted, {})).status, 401)
  assert.equal((await reader(opted, other)).status, 404)
  assert.equal((await reader(opted, candidate)).status, 404)
  assert.equal((await reader(opted, viewer, { origin: 'https://other.example.org' })).status, 403)
  assert.equal((await reader({ ...opted, consent: false })).status, 400)
  assert.equal((await reader({ ...selection25, question: 'private' })).status, 400)
  assert.equal((await reader(selection25)).status, 404)
  assert.equal((await employer(report25, viewer)).status, 403)
  assert.equal((await employer({ ...report25, owner: 'viewer' }, candidate)).status, 400)
  assert.equal((await employer({ ...stop25, confirm: false }, candidate)).status, 400)
  assert.equal((await employer(stop25)).status, 409)
  assert.equal((await reader(opted)).status, 200)
  assert.equal((await reader(selection25)).status, 200)
  const activity25 = await employer(report25, candidate)
  assert.equal(activity25.headers.get('cache-control'), 'private, no-store')
  const reports25 = await activity25.json()
  assert.equal(reports25.length, 1)
  assert.equal(reports25[0].visits, 1)
  assert.equal(reports25[0].roles.length, 1)
  assert.equal(reports25[0].skills.length, 0)
  assert.equal((await reader({ ...selection25, kind: 'skill' })).status, 404)
  assert(!JSON.stringify(reports25).includes(opted.visit))
  assert.deepEqual(await (await employer(report25)).json(), [])
  assert.deepEqual(await (await employer(stop25, candidate)).json(), [])
  assert.equal((await reader(opted)).status, 404)
  const stopped = await (await reader(open)).json()
  assert.equal(stopped.activityEpoch, undefined)
  assert.equal(stopped.copy.profile.name, 'Gateway fixture')
  // Check the entire private API surface while the guest holds a valid link.
  const routes = readdirSync('app/api', { recursive: true }).filter(
    (p) => p.endsWith('/route.ts') && p !== 'reader/route.ts',
  )
  for (const route of routes) {
    const path = '/api/' + route.replace('/route.ts', '')
    for (const method of ['GET', 'POST']) {
      const denied = await mf.dispatchFetch('http://localhost' + path, {
        method,
        headers: viewer,
        redirect: 'manual',
      })
      assert.equal(denied.status, 403, path)
      assert.equal(denied.headers.get('cache-control'), 'private, no-store')
    }
  }
  assert.equal((await visit('/employer?view=shared', viewer)).status, 200)
  console.log('Private API routes isolated from employer accounts', routes.length)
  // Exercise every page through the production router, including cold renders.
  const pages = readdirSync('app', { recursive: true }).filter(
    (p) => p === 'page.tsx' || p.endsWith('/page.tsx'),
  )
  for (const page of pages) {
    const path = '/' + page.replace(/\/?page\.tsx$/, '').replace('[handle]', link.path)
    const guest = await visit(path + '?mode=personal', viewer)
    if (path === '/p' || path === entry) assert.equal(guest.status, 200, path)
    else {
      assert.equal(guest.status, 303, path)
      assert.equal(guest.headers.get('location'), '/p', path)
    }
    for (const scope of ['personal', 'sample']) {
      const result = await mf.dispatchFetch('http://localhost' + path + '?mode=' + scope, {
        headers: identity,
      })
      assert.equal(result.status, 200, path)
      assert.match(result.headers.get('content-type'), /text\/html/, path)
      const html = await result.text()
      assert.match(html, /<main[\s>]/i, path)
      assert(!html.includes('Fixture author'), path)
      assert(!html.includes('fixture@example.org'), path)
    }
  }
  console.log('Page routes rendered in both workspaces', pages.length)
  assert.equal((await employer({ action: 'revoke', token: link.token }, candidate)).status, 200)
  assert.equal((await reader(open)).status, 404)
  assert.equal((await reader(verify)).status, 404)
  const market = { mode: 'sample', orgId: 'market-sample', as: 'reader' }
  const landing = await mf.dispatchFetch('http://localhost/marketplace?mode=sample', {
    headers: identity,
  })
  assert.equal(landing.status, 200)
  assert.match(await landing.text(), /marketplace/i)
  const browse = await api(market)
  assert.equal(browse.status, 200)
  const catalog = await browse.json()
  assert.equal(catalog.view.market.listings.length, 4)
  assert(!JSON.stringify(catalog).includes('Creases followed'))
  const purchase = {
    ...market,
    version: 1,
    cmd: { type: 'order', listing: 'seals', plan: 'pilot', simulate: true, confirm: true },
  }
  assert.equal((await api(purchase, {}, {})).status, 401)
  assert.equal((await api(purchase, { origin: 'https://elsewhere.example' })).status, 403)
  assert.equal((await api({ ...purchase, mode: 'personal' })).status, 400)
  assert.equal((await api({ ...purchase, cmd: { ...purchase.cmd, paid: true } })).status, 400)
  // A scheduled event without explicit provider configuration must be inert.
  const trigger = await (await mf.getWorker()).scheduled({ cron: '*/15 * * * *' })
  assert.equal(trigger.outcome, 'ok')
  assert.equal((await (await finance(mode)).json()).version, 0)
  const saved = await (await read()).json()
  assert.equal(saved.data.profile.name, 'Fixture author')
  assert.equal(saved.version, 1)
  assert.equal(
    (
      await write(
        JSON.stringify({ coach: true, consent: true, symptom: 'test', clue: 'test' }),
        good,
      )
    ).status,
    400,
  )
})
test('private interview route, offline setup and microphone-only LiveKit grants', async (t) => {
  const base = resolve('dist/server')
  const fixture = {
    LIVEKIT_API_KEY: 'fixture',
    LIVEKIT_API_SECRET: 'token-test-only-no-external-access'.repeat(2),
    LIVEKIT_URL: 'wss://example.livekit.cloud',
    WEBUME_VOICE_ENABLED: 'true',
  }
  for (const variant of ['offline', 'trial', 'live']) {
    const bindings =
      variant === 'offline'
        ? {}
        : variant === 'live'
          ? fixture
          : {
              ...fixture,
              LIVEKIT_API_KEY: '',
              LIVEKIT_API_SECRET: '',
              WEBUME_ONE_CALL: 'dummy',
              WEBUME_ONE_CALL_ROOM: 'webume-interview-example',
              WEBUME_ONE_CALL_UNTIL: new Date(Date.now() + 100000).toISOString(),
            }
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
      bindings: { ...bindings, WEBUME_STUDIO_ACCOUNTS: 'one@example.org' },
    })
    t.after(() => mf.dispose())
    const db = await mf.getD1Database('DB')
    await migrate(db)
    const headers = {
      'oai-authenticated-user-id': 'one',
      'oai-authenticated-user-email': 'one@example.org',
      'Content-Type': 'application/json',
      'X-Webume-Action': 'call',
    }
    const call = (h = headers, consent = true) =>
      mf.dispatchFetch('http://localhost/api/livekit/token', {
        method: 'POST',
        headers: h,
        body: JSON.stringify({ consent }),
      })
    const landing = await mf.dispatchFetch('http://localhost/interview', { headers })
    assert.equal(landing.status, 200)
    assert.match(await landing.text(), /Ellis/)
    assert.equal((await call({})).status, 401)
    assert.equal((await call({ ...headers, 'sec-fetch-site': 'cross-site' })).status, 403)
    assert.equal((await call(headers, false)).status, 400)
    if (variant === 'offline') {
      assert.equal((await call()).status, 503)
      continue
    }
    if (variant === 'trial') {
      const results = await Promise.all([call(), call()])
      assert.equal(results.filter((r) => r.ok).length, 1)
      assert.equal((await call()).status, 503)
      continue
    }
    const r = await call()
    assert.equal(r.status, 200)
    assert.match(r.headers.get('cache-control'), /no-store/)
    const { token, roomName } = await r.json()
    const { TokenVerifier } = await import('livekit-server-sdk')
    const p = await new TokenVerifier(fixture.LIVEKIT_API_KEY, fixture.LIVEKIT_API_SECRET).verify(
      token,
    )
    assert.equal(p.video.room, roomName)
    assert.match(roomName, /^webume-interview-/)
    assert.equal(p.video.canPublishData, false)
    const raw = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'))
    assert.deepEqual(raw.video.canPublishSources, ['microphone'])
    assert.equal(raw.exp - raw.nbf, 120)
    assert.equal(raw.roomConfig.agents.length, 1)
    assert.equal(raw.roomConfig.agents[0].agentName, 'webume-interviewer-v1')
    assert.equal(raw.roomConfig.maxParticipants, 2)
    assert.equal(JSON.parse(raw.roomConfig.agents[0].metadata).guest, raw.sub)
    assert.ok(!JSON.stringify(raw).includes('one@example.org'))
    assert.notEqual((await (await call()).json()).roomName, roomName)
    assert.equal((await call()).status, 200)
    assert.equal((await call()).status, 429)
    const status = async (h) =>
      (
        await (
          await mf.dispatchFetch('http://localhost/api/studio?mode=personal', { headers: h })
        ).json()
      ).voice
    assert.equal(await status(headers), 'offline')
    assert.equal(await status({ ...headers, 'oai-authenticated-user-id': 'two' }), 'live')
    assert.equal((await call({ ...headers, 'oai-authenticated-user-id': 'two' })).status, 200)
  }
})
