import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { employerStories, draftFrom, pendingStory, skillIdeas } from '../domain/stories.ts'
import { Miniflare } from 'miniflare'
import {
  sample,
  readProfile,
  profileExport,
  empty,
  findMatch,
  transition,
  command,
} from '../domain/studio.ts'
import { apply, partition, load, assigned, Conflict } from '../domain/store.ts'
const actor = { userId: 'a', email: 'a@example.org' },
  other = { userId: 'b', email: 'b@example.org' }
const src = sample(),
  c = src.cases[0]
const trial = {
  type: 'match',
  ticket: 'US-1',
  buyer: 'Alpha',
  model: c.model,
  query: c.symptom + ' ' + c.clue,
  minutes: 13,
  baseline: 'Normal search',
}
const approve = (id) => ({ type: 'review', id, accept: true, note: 'Source and evidence checked.' })
const score = (id) => ({
  type: 'score',
  id,
  accept: true,
  note: 'Confirmed the comparison in the source.',
  usual: false,
  minutes: 6,
})
const share = (id) => ({ type: 'invite', email: other.email, id })
const run = (s, cmd) => transition(s, cmd, { mode: 'sample' })
test('profile bridge round-trips metrics and omits contact information and cases', () => {
  const p = profileExport(src)
  p.basics.email = 'private@example.org'
  p.experience[0].secret = 'secret'
  const v = readProfile(p)
  assert.equal(v.chapters[0].metrics[0].value, '12')
  assert(!JSON.stringify(v).includes('private@example.org'))
  assert(!JSON.stringify(v).includes('secret'))
  assert(!JSON.stringify(p).includes(c.clue))
  const imported = run(src, { type: 'import', ...v })
  assert.equal(imported.chapters.length, 3)
  assert.deepEqual(imported.cases, src.cases)
})
test('wrong model, weak clues, ambiguous ties, and withdrawn cases decline', () => {
  for (const [cards, model, query] of [
    [[c], 'unknown', trial.query],
    [[c], c.model, c.symptom],
    [[c, { ...c, id: 'twin' }], c.model, trial.query],
    [[{ ...c, status: 'Withdrawn' }], c.model, trial.query],
  ]) {
    assert.equal(findMatch(cards, model, query).match, null)
  }
  assert.equal(findMatch(src.cases, 'ATLAS-40', trial.query).match, 'c0')
})
test('evidence and explicit consent required at submission, drafts permitted', () => {
  for (const d of [
    { ...c, consent: false },
    { ...c, evidence: '' },
    { ...c, chapter: 'missing' },
  ]) {
    assert.throws(() => run(src, { type: 'save', data: d, submit: true }))
  }
  const draft = run(src, {
    type: 'save',
    data: { ...c, consent: false, evidence: '' },
    submit: false,
  })
  assert.equal(draft.cases[0].status, 'Draft')
  assert.throws(() => run(src, { type: 'save', id: c.id, data: c, submit: false }))
})
test('return and revision retain both immutable review reference and series ID', () => {
  const v = run(src, { ...approve('c1'), accept: false })
  const updated = run(v, {
    type: 'save',
    id: 'c1',
    data: { ...v.cases[1], consent: true },
    submit: true,
  })
  assert.equal(updated.cases[0].version, 2)
  assert.equal(updated.cases[0].series, 'c1')
  assert.equal(updated.cases.find((c) => c.id === 'c1').status, 'Withdrawn')
  assert.equal(updated.cases[0].status, 'In review')
})
test('no duplicate normalized buyer-ticket pair and no repeat credit or missing reference', () => {
  const v = run(src, trial)
  assert.throws(() => run(v, { ...trial, buyer: 'ALPHA', ticket: 'us1' }))
  const id = v.tickets[0].id
  const ok = run(v, score(id))
  assert.throws(() => run(ok, score(id)))
  const withdrawn = run(v, { type: 'withdraw', id: 'c0' })
  assert.throws(() => run(withdrawn, score(id)))
  assert.deepEqual(withdrawn.credits, src.credits)
  const decline = run(src, { ...trial, model: 'Wrong' })
  assert.throws(() => run(decline, score(decline.tickets[0].id)))
})
test('input validation discards untrusted ownership, status and money', () => {
  const result = command.parse({
    ...trial,
    owner: 'b',
    cents: 50000000,
    reviewer: 'attacker',
    match: 'c1',
  })
  assert.deepEqual(result, trial)
  assert.throws(() => command.parse({ ...trial, minutes: -3 }))
  assert.throws(() => command.parse({ ...trial, query: 'x'.repeat(1500) }))
})
async function dbTest(t) {
  const mf = new Miniflare({
    modules: true,
    script: 'export default {fetch(){return new Response("test")}}',
    d1Databases: ['DB'],
    cf: false,
  })
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('DB')
  const sql = readFileSync('drizzle/0000_slow_spiral.sql', 'utf8').split('--> statement-breakpoint')
  for (const s of sql) await db.prepare(s).run()
  return db
}
test('D1 first save, reload, sample isolation, stale edit, concurrent edit, erasure', async (t) => {
  const db = await dbTest(t),
    space = partition('a', 'personal')
  await apply(db, actor, 'sample', 0, trial)
  assert.equal((await load(db, partition('a', 'sample'))).data.tickets.length, 9)
  assert.deepEqual((await load(db, space)).data, empty())
  const cmd = { type: 'profile', data: src.profile }
  const results = await Promise.allSettled([
    apply(db, actor, 'personal', 0, cmd),
    apply(db, actor, 'personal', 0, cmd),
  ])
  assert.equal(results.filter((v) => v.status === 'fulfilled').length, 1)
  assert.equal((await load(db, space)).data.profile.name, src.profile.name)
  assert.deepEqual((await load(db, partition('b', 'personal'))).data, empty())
  await assert.rejects(apply(db, actor, 'personal', 0, cmd), Conflict)
  await apply(db, actor, 'personal', 1, { type: 'clear', confirm: 'CLEAR' })
  assert.deepEqual((await load(db, space)).data, empty())
})
test('D1 personal pilot with named reviewer, approval and one reused version across two buyers', async (t) => {
  const db = await dbTest(t),
    space = partition('a', 'personal')
  const state = () => load(db, space)
  const send = async (cmd) => apply(db, actor, 'personal', (await state()).version, cmd)
  const initial = await send({ type: 'chapter', data: src.chapters[0] })
  const draft = await send({
    type: 'save',
    data: { ...c, chapter: initial.data.chapters[0].id },
    submit: true,
  })
  const id = draft.data.cases[0].id
  await assert.rejects(send(approve(id)), /different signed-in/)
  await assert.rejects(send({ ...share(id), email: actor.email }), /other than yourself/)
  const oldGrant = await send(share(id))
  const inv = await send(share(id))
  await assert.rejects(assigned(db, other, oldGrant.token))
  await assert.rejects(assigned(db, actor, inv.token))
  await assert.rejects(assigned(db, { userId: 'c', email: 'c@example.org' }, inv.token))
  assert.equal((await assigned(db, other, inv.token)).entry.id, id)
  await assert.rejects(assigned(db, other, inv.token, approve('other')))
  await assigned(db, other, inv.token, approve(id))
  await assert.rejects(assigned(db, other, inv.token, approve(id)))
  for (const buyer of ['Alpha', 'Beta']) {
    const m = await send({ ...trial, buyer })
    const ticket = m.data.tickets[0]
    assert.equal(ticket.match, id)
    assert.equal(ticket.buyer, buyer)
    await assert.rejects(send(score(ticket.id)), /different signed-in/)
    const link = await send(share(ticket.id))
    await assigned(db, other, link.token, score(ticket.id))
    await assert.rejects(assigned(db, other, link.token, score(ticket.id)))
  }
  const current = (await state()).data
  assert.deepEqual(
    current.credits.map((e) => [e.source, e.cents]),
    [
      [id, 2500],
      [id, 2500],
    ],
  )
  await send({ type: 'withdraw', id })
  assert.equal((await send({ ...trial, buyer: 'Gamma' })).data.tickets[0].match, null)
  assert.equal((await state()).data.credits.length, 2)
})

test('Webume integration projects a minimal transferable profile for the importer', async () => {
  const { projectCareer } =
    await import('../integration/webume/src/app/api/export/legacy/projection.ts')
  const full = profileExport(src)
  full.basics.email = 'secret'
  full.experience[0].companyInfo.domain = 'secret'
  full.experience[0].id = 'secret'
  const data = projectCareer(full)
  assert(!JSON.stringify(data).includes('secret'))
  assert.deepEqual(readProfile(data), readProfile(full))
})
test('matched-time medians exclude misses and the reuse metric needs distinct buyers', async () => {
  const { comparison } = await import('../domain/studio.ts')
  const t = src.tickets[0]
  const items = [
    t,
    { ...t, buyer: 'acme', minutes: 23 },
    { ...t, buyer: 'acme', score: { ...t.score, accept: false }, minutes: 1000 },
  ]
  assert.deepEqual(comparison(items), { paired: 2, usual: '21.0', assisted: '8.0', repeated: 1 })
  assert.equal(comparison([]).assisted, null)
})
test('story suggestions draw from the author, never evidence or an assumed outcome', () => {
  const initial = draftFrom(c)
  assert.equal(initial.situation, c.symptom)
  assert.equal(initial.insight, c.clue)
  assert.deepEqual(pendingStory(initial), ['What I did', 'What changed'])
  assert.ok(skillIdeas(initial, []).includes('Quality control'))
  for (const value of [c.cause, c.evidence, c.limits, c.reviewer, c.note])
    assert.ok(!JSON.stringify(initial).includes(value))
})
test('employer stories require explicit permission for a complete saved version', () => {
  const id = 'c2',
    data = draftFrom(src.cases[2])
  const start = run(src, { type: 'saveStory', id, data, included: true })
  const permission = { type: 'includeStory', id, permission: true }
  assert.throws(() => run(start, permission), /four parts/)
  const full = {
    ...data,
    action: 'I listened to the team.',
    result: 'Each request had an owner.',
    skills: ['Handoffs'],
    evidence: 'SECRET',
    included: true,
  }
  const saved = run(start, { type: 'saveStory', id, data: full })
  assert.deepEqual(employerStories(saved, 'j1'), [])
  assert.throws(() => run(saved, { ...permission, permission: false }))
  assert.throws(() =>
    run(saved, { type: 'saveStory', id, data: { ...full, skills: ['Ops', 'ops'] } }),
  )
  assert.throws(() => run(saved, { type: 'saveStory', id: 'no-such-id', data: full }))
  const visible = run(saved, permission)
  const output = employerStories(visible, 'j1')
  assert.equal(output.length, 1)
  assert.equal(output[0].result, full.result)
  assert.ok(!JSON.stringify(output).includes('SECRET'))
  assert.ok(!JSON.stringify(profileExport(visible)).includes(full.result))
  assert.deepEqual(employerStories(visible, 'j0'), [])
  assert.equal(visible.cases[2].status, 'Draft')
  assert.equal(visible.cases[2].consent, false)
  assert.deepEqual(visible.credits, src.credits)
  const edit = run(visible, { type: 'saveStory', id, data: full })
  assert.deepEqual(employerStories(edit, 'j1'), [])
  const moved = run(visible, {
    type: 'save',
    id,
    submit: false,
    data: { ...src.cases[2], chapter: 'j0' },
  })
  assert.equal(moved.stories.find((s) => s.id === id).chapter, 'j0')
  assert.deepEqual(employerStories(moved, 'j0'), [])
  assert.ok(!run(visible, { type: 'discard', id }).stories.some((s) => s.id === id))
})
test('withdrawals hide linked stories and a revised case carries only a private copy', () => {
  const show = { type: 'includeStory', id: 'c1', permission: true }
  const visible = run(src, show)
  const withdrawn = run(visible, { type: 'withdraw', id: 'c1' })
  assert.deepEqual(employerStories(withdrawn, 'j1'), [])
  assert.throws(() => run(withdrawn, show))
  const returned = run(visible, { ...approve('c1'), accept: false })
  const revised = run(returned, { type: 'save', id: 'c1', submit: false, data: src.cases[1] })
  assert.equal(revised.stories[0].id, revised.cases[0].id)
  assert.equal(revised.stories[0].included, false)
  assert.deepEqual(employerStories(revised, 'j1'), [])
})
test('one transaction saves interview, role and private story, scoped away from reviewers', async (t) => {
  const db = await dbTest(t),
    state = () => load(db, partition(actor.userId, 'personal'))
  const send = async (cmd) => apply(db, actor, 'personal', (await state()).version, cmd)
  const req = {
    type: 'interviewDraft',
    role: 'Director',
    company: 'Test only',
    data: c,
    career: { action: 'I checked the log.', result: 'We located a missing record.' },
  }
  await assert.rejects(send({ ...req, career: { action: 'x'.repeat(1201), result: '' } }))
  assert.deepEqual((await state()).data, empty())
  await send(req)
  const { data: ds, version } = await state()
  assert.equal(version, 1)
  assert.equal(ds.chapters.length, 1)
  assert.equal(ds.stories.length, 1)
  const id = ds.cases[0].id
  assert.equal(ds.stories[0].id, id)
  assert.equal(ds.stories[0].included, false)
  assert.deepEqual((await load(db, partition(other.userId, 'personal'))).data, empty())
  await send({ type: 'save', id, data: { ...ds.cases[0], consent: true }, submit: true })
  const permit = await send(share(id))
  await send({ type: 'includeStory', id, permission: true })
  const reviewer = await assigned(db, other, permit.token)
  assert.ok(!JSON.stringify(reviewer).includes(req.career.result))
  await assigned(db, other, permit.token, approve(id))
  assert.equal((await state()).data.stories[0].included, true)
  await send({ type: 'clear', confirm: 'CLEAR' })
  assert.deepEqual((await state()).data, empty())
})

import { partners } from '../domain/partner-store.ts'
const reader = { userId: 'r', email: 'r@example.org' }
const testCmd = {
  type: 'test',
  ticket: 'RD-1',
  model: c.model,
  query: trial.query,
  baseline: 'Shift problem',
  minutes: 13,
  confirm: true,
}
const verdict = { accept: true, confirm: true, note: 'Matched batch A-19 to the closed report.' }
const join = { type: 'join', confirm: true }
const qualify = {
  type: 'qualify',
  scope: c.model,
  reference: 'Training record Q-14',
  confirm: true,
}
async function team(t) {
  const db = await dbTest(t)
  let now = Date.UTC(2026, 11, 20)
  const state = () => load(db, partition('a', 'personal'))
  const studio = async (cmd) => apply(db, actor, 'personal', (await state()).version, cmd)
  const a = await studio({ type: 'chapter', data: src.chapters[0] })
  const source = (
    await studio({ type: 'save', data: { ...c, chapter: a.data.chapters[0].id }, submit: true })
  ).data.cases[0].id
  const once = await studio(share(source))
  const create = async (name) =>
    partners(
      db,
      actor,
      { mode: 'personal', version: (await state()).version, cmd: { type: 'create', name } },
      now,
    )
  const orgId = (await create('Coast')).view.id
  const act = async (who, cmd, extra = {}) =>
    partners(
      db,
      who,
      { mode: 'personal', orgId, version: (await state()).version, cmd, ...extra },
      now,
    )
  const owner = (cmd, extra) => act(actor, cmd, extra)
  const expert = async () => (await owner()).view.members.find((v) => v.role === 'reviewer').id
  const review = async () => {
    await act(other, join)
    await act(reader, join)
    const id = await expert()
    await owner({ ...qualify, id })
    const g = (await owner({ type: 'request', source, expert: id, confirm: true })).view.grants[0]
    await act(other, { type: 'decide', id: g.id, ...verdict })
    return g.id
  }
  const issue = async (limit = 1, days = 30) => {
    const id = await review()
    await owner({ type: 'issue', id, limit, days, agreement: 'Closed trial 1', confirm: true })
    return id
  }
  for (const [role, who] of [
    ['reviewer', other],
    ['reader', reader],
  ])
    await owner({ type: 'invite', role, email: who.email })
  return {
    state,
    act,
    owner,
    expert,
    review,
    issue,
    orgId,
    source,
    studio,
    create,
    db,
    once,
    later: (days) => (now += days * 86400000),
  }
}
test('Independent pilot blocks self-invites, impersonation, wrong accounts, expired invites and tenant crossover', async (t) => {
  const { owner, act, source, create, later, db } = await team(t)
  await assert.rejects(owner({ type: 'invite', role: 'reader', email: actor.email }))
  await assert.rejects(owner(null, { as: 'reader' }))
  await assert.rejects(act({ userId: 'x', email: 'x@example.org' }))
  const invited = await act(other)
  assert.equal(invited.view.pending, true)
  assert(!JSON.stringify(invited).includes(source))
  assert.equal(invited.view.members.length, 0)
  await act(other, join)
  await assert.rejects(act({ ...other, userId: 'imposter' }))
  await assert.rejects(act(other, { ...qualify, id: 'expert' }))
  const second = await create('Fork')
  await assert.rejects(act(other, undefined, { orgId: second.view.id }))
  assert.equal((await act(other)).list.length, 1)
  assert.equal(
    (await partners(db, reader, { mode: 'personal' }, Date.UTC(2026, 11, 20))).list.length,
    1,
  )
  later(7)
  await assert.rejects(act(reader, join))
})
test('Independent reviewer, licensed locked ticket and exactly one credit with separate private views', async (t) => {
  const { state, owner, act, source, expert, once, db } = await team(t)
  const id = await expert()
  await act(other, join)
  await act(reader, join)
  const request = { type: 'request', source, expert: id, confirm: true }
  await assert.rejects(owner(request))
  await owner({ ...qualify, id })
  const g = (await owner(request)).view.grants[0]
  const reviewer = await act(other)
  assert.equal(reviewer.view.grants[0].facts.evidence, c.evidence)
  for (const value of [src.chapters[0].company, reader.email, qualify.reference])
    assert(!JSON.stringify(reviewer).includes(value))
  const decision = { type: 'decide', id: g.id, ...verdict }
  const issue = { type: 'issue', id: g.id, limit: 1, days: 5, agreement: 'AGR-14', confirm: true }
  await assert.rejects(owner(issue))
  await assert.rejects(owner(decision))
  await assert.rejects(act(reader, decision))
  await act(other, decision)
  assert.equal((await state()).data.cases[0].status, 'Approved')
  await assert.rejects(assigned(db, other, once.token))
  await assert.rejects(act(other, decision))
  await owner(issue)
  const v = (await state()).version
  const contenders = await Promise.allSettled(
    ['RD-1', 'RD-2'].map((ticket) => act(reader, { ...testCmd, ticket }, { version: v })),
  )
  assert.equal(contenders.filter((x) => x.status === 'fulfilled').length, 1)
  const view = await act(reader)
  const run = view.view.runs[0]
  assert.equal(run.hint.clue, c.clue)
  for (const value of [c.cause, c.evidence, other.email, 'AGR-14', source])
    assert(!JSON.stringify(view).includes(value))
  assert.equal((await act(other)).view.runs.length, 0)
  await assert.rejects(act(reader, { ...testCmd, ticket: run.ticket.toLowerCase() }))
  assert.equal((await act(reader, { ...testCmd, ticket: 'other' })).view.runs[0].status, 'No match')
  assert.equal((await owner()).view.grants[0].status, 'Limit reached')
  const grade = { type: 'grade', id: run.id, ...verdict, usual: false }
  const answer = { type: 'answer', id: run.id, answer: 'A bad lot', minutes: 5 }
  await assert.rejects(act(other, grade))
  await act(reader, answer)
  await assert.rejects(act(reader, answer))
  await assert.rejects(act(reader, grade))
  await assert.rejects(owner(grade))
  assert.equal((await state()).data.credits.length, 0)
  assert.equal((await act(other)).view.runs[0].response.answer, 'A bad lot')
  await act(other, grade)
  await assert.rejects(act(other, grade))
  assert.equal((await state()).data.credits[0].cents, 2500)
  assert.equal((await state()).data.tickets[0].score.minutes, 5)
  await owner({ type: 'revoke', id: g.id })
  assert.equal((await state()).data.credits.length, 1)
})
for (const why of ['expiry', 'qualification', 'removal', 'withdrawal', 'revocation']) {
  test('Stops open ticket at ' + why + ' and preserves the use count', async (t) => {
    const { owner, act, issue, later, expert, studio, source, state } = await team(t)
    const id = await issue(5, why === 'qualification' ? 120 : 30)
    const r = (await act(reader, testCmd)).view.runs[0]
    assert(r.hint)
    await owner({ type: 'pause', paused: true })
    assert.equal((await act(reader)).view.runs.length, 0)
    await assert.rejects(act(reader, { ...testCmd, ticket: 'another' }))
    await owner({ type: 'pause', paused: false })
    if (why === 'expiry') later(30)
    if (why === 'qualification') later(90)
    if (why === 'removal') await owner({ type: 'remove', id: await expert() })
    if (why === 'withdrawal') await studio({ type: 'withdraw', id: source })
    if (why === 'revocation') await owner({ type: 'revoke', id })
    assert(!(await act(reader)).view.runs[0].hint)
    await assert.rejects(act(reader, { type: 'answer', id: r.id, answer: 'Bad lot', minutes: 3 }))
    assert.equal((await owner()).view.grants[0].license.used, 1)
    assert.equal((await state()).data.credits.length, 0)
  })
}
test('Rehearsals stay isolated from the owner’s personal organizations and existing records', async (t) => {
  const { owner, db, state, act, issue, studio } = await team(t)
  await issue()
  const baseline = await state()
  const result = await partners(db, actor, { mode: 'sample', as: 'reader', orgId: 'harbor' })
  assert.equal(result.view.role, 'reader')
  assert.equal(result.list.length, 1)
  assert.deepEqual(await state(), baseline)
  const run = (await act(reader, testCmd)).view.runs[0]
  await act(reader, { type: 'answer', id: run.id, answer: 'A bad lot', minutes: 5 })
  await act(other, { type: 'grade', id: run.id, ...verdict, usual: false, accept: false })
  assert.equal((await owner()).view.runs[0].status, 'Declined')
  assert.equal((await state()).data.credits.length, 0)
  await studio({ type: 'clear', confirm: 'CLEAR' })
  await assert.rejects(act(other))
  assert.deepEqual((await state()).data, empty())
})

test('Returned evidence cannot be licensed, and a resubmission requires a new review', async (t) => {
  const { act, owner, expert, source, state, studio } = await team(t)
  await act(other, join)
  const id = await expert()
  await owner({ ...qualify, id })
  const g = (await owner({ type: 'request', source, expert: id, confirm: true })).view.grants[0]
  await act(other, {
    type: 'decide',
    id: g.id,
    ...verdict,
    accept: false,
    note: 'Missing lot reference in evidence.',
  })
  await assert.rejects(
    owner({ type: 'issue', id: g.id, agreement: 'Test-10', days: 4, limit: 4, confirm: true }),
  )
  const returned = (await state()).data.cases[0]
  assert.equal(returned.status, 'Returned')
  await studio({
    type: 'save',
    id: source,
    data: { ...returned, evidence: 'Updated lot file A-191' },
    submit: true,
  })
  const view = (await owner()).view
  assert.equal(view.sources[0].revision, 2)
  assert.notEqual(view.sources[0].id, g.source)
  assert.equal(view.grants[0].status, 'Source unavailable')
  assert.equal((await act(other)).view.grants.length, 0)
})
test('Two independent organizations may each use the same licensed revision once', async (t) => {
  const { act, owner, source, state, issue, create } = await team(t)
  await issue()
  const orgId = (await create('South')).view.id
  const dest = { orgId }
  const reader2 = { userId: 'r2', email: 'r2@example.org' },
    expert2 = { userId: 'q', email: 'q@example.org' }
  for (const [account, role] of [
    [reader2, 'reader'],
    [expert2, 'reviewer'],
  ]) {
    await owner({ type: 'invite', role, email: account.email }, dest)
    await act(account, join, dest)
  }
  const id = (await owner(undefined, dest)).view.members.find((m) => m.email === expert2.email).id
  await owner({ ...qualify, id }, dest)
  const g = (await owner({ type: 'request', source, expert: id, confirm: true }, dest)).view
    .grants[0]
  await act(expert2, { type: 'decide', id: g.id, ...verdict }, dest)
  await owner(
    { type: 'issue', id: g.id, limit: 1, days: 30, agreement: 'S-01', confirm: true },
    dest,
  )
  await assert.rejects(act(reader, testCmd, dest))
  for (const [r, x, where] of [
    [reader, other, {}],
    [reader2, expert2, dest],
  ]) {
    const run = (await act(r, testCmd, where)).view.runs[0]
    assert(run.hint)
    await act(r, { type: 'answer', id: run.id, answer: 'A bad lot', minutes: 4 }, where)
    await act(x, { type: 'grade', id: run.id, ...verdict, usual: false }, where)
  }
  const saved = (await state()).data
  assert.equal(
    saved.credits.reduce((s, r) => s + r.cents, 0),
    5000,
  )
  assert.equal(new Set(saved.tickets.map((t) => t.buyer)).size, 2)
  assert.equal(new Set(saved.credits.map((t) => t.source)).size, 1)
})
