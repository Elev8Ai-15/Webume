import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate as next } from 'node:timers/promises'
import { liveCall } from '../app/interview/live-call.ts'
import { suggest, mergeTurn } from '../domain/interview.ts'

function setup(t, opts = {}) {
  const prior = globalThis.fetch,
    doc = globalThis.document
  const s = {
    events: [],
    end: [],
    turns: [],
    blocked: [],
    fetch: 0,
    closed: 0,
    disconnect: 0,
    removed: 0,
    played: 0,
    attached: 0,
  }
  const track = {
    stop() {
      s.closed++
    },
    async mute() {
      s.muted = true
    },
    async unmute() {
      s.muted = false
    },
  }
  class Room extends EventEmitter {
    constructor() {
      super()
      s.room = this
    }
    localParticipant = {
      identity: 'guest',
      publishTrack: async (m, o) => {
        s.pub = [m === track, o.source]
      },
    }
    registerTextStreamHandler(topic, handler) {
      s.topic = topic
      s.read = handler
    }
    async connect(url, token) {
      s.connected = [url, token]
    }
    async disconnect() {
      s.disconnect++
    }
    async startAudio() {
      s.resumed = true
    }
  }
  globalThis.fetch = async (url, init) => {
    s.fetch++
    s.url = url
    s.body = JSON.parse(init.body)
    s.header = init.headers['X-Webume-Action']
    return opts.tokenError
      ? Response.json({ error: 'Already used' }, { status: 429 })
      : Response.json({ token: 'test', url: 'wss://example.invalid' })
  }
  globalThis.document = {
    body: {
      appendChild() {
        s.attached++
      },
    },
  }
  const call = liveCall(
    {
      state: (v) => s.events.push(v),
      end: (v) => s.end.push(v),
      blocked: (v) => s.blocked.push(v),
      turn: (v) => {
        s.turns = mergeTurn(s.turns, [v])
      },
    },
    async () => ({
      Room,
      RoomEvent: new Proxy({}, { get: (_, key) => key }),
      Track: { Source: { Microphone: 'microphone' }, Kind: { Audio: 'audio' } },
      createLocalAudioTrack: async (cfg) => {
        s.cfg = cfg
        if (opts.deny) throw new DOMException('denied', 'NotAllowedError')
        if (opts.late) await new Promise((r) => (s.release = r))
        return track
      },
    }),
  )
  t.after(() => {
    call.stop()
    globalThis.fetch = prior
    globalThis.document = doc
  })
  s.call = call
  s.audio = {
    kind: 'audio',
    sid: 'track-1',
    attach: () => ({
      pause() {
        s.paused = true
      },
      remove() {
        s.removed++
      },
      async play() {
        s.played++
        if (s.played === 1) throw Error('gesture')
      },
    }),
  }
  return s
}
test('single microphone, playback recovery, captions, reconnect, mute and disconnect', async (t) => {
  const s = setup(t)
  await next()
  assert.deepEqual(s.pub, [true, 'microphone'])
  assert.ok(s.cfg.echoCancellation && s.cfg.noiseSuppression)
  assert.equal(s.url, '/api/livekit/token')
  assert.equal(s.header, 'call')
  assert.deepEqual(s.body, { consent: true })
  assert.deepEqual(s.connected, ['wss://example.invalid', 'test'])
  assert.equal(s.events.at(-1), 'Waiting for Ellis')
  const r = s.room
  r.emit('TrackSubscribed', s.audio)
  await next()
  assert.equal(s.attached, 1)
  assert.equal(s.blocked.at(-1), true)
  await s.call.resume()
  assert.equal(s.blocked.at(-1), false)
  assert.ok(s.resumed)
  r.emit('ActiveSpeakersChanged', [{ identity: 'agent' }])
  assert.equal(s.events.at(-1), 'Ellis is speaking')
  r.emit('ActiveSpeakersChanged', [{ identity: 'guest' }])
  assert.equal(s.events.at(-1), 'Listening')
  r.emit('Reconnecting')
  r.emit('Reconnected')
  assert.deepEqual(s.events.slice(-2), ['Reconnecting', 'Connected'])
  await s.call.mute(true)
  assert.equal(s.muted, true)
  await s.call.mute(false)
  assert.equal(s.muted, false)
  assert.equal(s.topic, 'lk.transcription')
  await s.read(
    {
      info: { id: '1' },
      readAll: async () =>
        '<expr type="expression" label="curious"/> <break time="0.3s"/> What was happening?',
    },
    { identity: 'agent' },
  )
  r.emit('TranscriptionReceived', [{ id: '2', text: 'The night', final: false }], {
    identity: 'guest',
  })
  assert.equal(suggest(s.turns).symptom, '')
  await s.read(
    {
      info: { id: 'dup', attributes: { 'lk.segment_id': '2', 'lk.transcription_final': 'true' } },
      readAll: async () => 'The morning shift.',
    },
    { identity: 'guest' },
  )
  r.emit('TranscriptionReceived', [{ id: '2', text: 'Old partial', final: false }], {
    identity: 'guest',
  })
  assert.equal(s.turns.length, 2)
  assert.equal(s.turns[0].text, 'What was happening?')
  assert.equal(suggest(s.turns).symptom, 'The morning shift.')
  r.emit('ParticipantDisconnected')
  r.emit('Disconnected')
  s.call.stop()
  assert.deepEqual(s.end, ['The interviewer left the call.'])
  assert.equal(s.closed, 1)
  assert.equal(s.disconnect, 1)
  assert.equal(s.removed, 1)
  assert.ok(s.paused)
})
test('Ellis speaks web-oo-may, captions display Webume and caller wording stays intact', async (t) => {
  const { config } = JSON.parse(
    readFileSync(new URL('../interviewer/livekit.json', import.meta.url), 'utf8'),
  )
  assert.match(config.greetingInstructions, /your AI interviewer at web-oo-may\./)
  assert.ok(config.instructions.includes('web-oo-may'))
  const s = setup(t)
  await next()
  await s.read(
    {
      info: { id: 'hello' },
      readAll: async () => 'Hi, I’m Ellis, your AI interviewer at web-oo-may.',
    },
    { identity: 'agent' },
  )
  s.room.emit(
    'TranscriptionReceived',
    [{ id: 'other', text: 'Welcome to Web oo may.', final: true }],
    { identity: 'agent' },
  )
  s.room.emit('TranscriptionReceived', [{ id: 'user', text: 'I say web-oo-may.', final: true }], {
    identity: 'guest',
  })
  assert.deepEqual(
    s.turns.map((x) => x.text),
    ['Hi, I’m Ellis, your AI interviewer at Webume.', 'Welcome to Webume.', 'I say web-oo-may.'],
  )
})
test('denied microphone never consumes a call', async (t) => {
  const s = setup(t, { deny: true })
  await next()
  assert.equal(s.fetch, 0)
  assert.match(s.end[0], /denied/)
})
test('late microphone after hangup is released before token request', async (t) => {
  const s = setup(t, { late: true })
  await next()
  s.call.stop()
  s.release()
  await next()
  assert.equal(s.closed, 1)
  assert.equal(s.fetch, 0)
  assert.equal(s.end.length, 0)
})
test('unavailable trial closes the microphone and never connects', async (t) => {
  const s = setup(t, { tokenError: true })
  await next()
  assert.equal(s.fetch, 1)
  assert.equal(s.closed, 1)
  assert.equal(s.room, undefined)
  assert.deepEqual(s.end, ['Already used'])
})
test('only the final caller text can enter draft fields', () => {
  const turns = [
    'What equipment was involved?',
    'A hand scanner.',
    'How did you verify that?',
    'A redacted report.',
    'You could name it a test.',
  ].map((text, i) => ({ who: i % 2 ? 'You' : 'Ellis', id: String(i), final: true, text }))
  const notes = suggest(turns)
  assert.equal(notes.model, 'A hand scanner.')
  assert.equal(notes.evidence, 'A redacted report.')
  assert.equal(notes.title, '')
})
test('a spoken correction replaces the obsolete answer and a stop request is never a clue', () => {
  const turns = [
    'What was happening?',
    'The evening shift.',
    'What did you notice?',
    'Actually, I meant the morning shift.',
    'What tipped you off?',
    'Please end this interview now.',
  ].map((text, i) => ({ who: i % 2 ? 'You' : 'Ellis', text, id: String(i), final: true }))
  const notes = suggest(turns)
  assert.equal(notes.symptom, 'Actually, I meant the morning shift.')
  assert.equal(notes.clue, '')
  assert.doesNotMatch(JSON.stringify(notes), /evening|end this interview/)
})

test('All seven interview prompts and adaptive followups map to the right untagged notes', async () => {
  const { questions, question } = await import('../domain/interview.ts')
  const lines = questions.flatMap(([key, text], i) => [
    { id: 'q' + i, text, who: 'Ellis', final: true },
    { id: 'a' + i, text: 'My ' + key, who: 'You', final: true },
  ])
  const draft = suggest(lines)
  for (const [k] of questions) assert.equal(draft[k], 'My ' + k, k)
  for (const [n, answer] of [
    [1, 'Morning shift'],
    [1, 'The shelf'],
    [1, 'A new manager'],
    [4, 'I suspect'],
  ]) {
    const text = question(n, [{ who: 'You', text: answer }])
    assert.equal(
      suggest([
        { who: 'Ellis', text, final: true },
        { who: 'You', text: 'Followup', final: true },
      ])[questions[n][0]],
      'Followup',
      text,
    )
  }
})
test('Explicit stops work across guided and live transcripts without mistaking career stories for commands', async () => {
  const { stopRequest } = await import('../domain/interview.ts')
  for (const text of [
    'Please end this interview now.',
    'I’d like to stop now.',
    'Stop, please.',
    'Could we end the call?',
    'Can you please stop recording?',
    'Hang up.',
    'Goodbye!',
  ]) {
    assert(stopRequest(text), text)
    assert.equal(suggest([{ who: 'You', text, key: 'clue', final: true }]).clue, '')
  }
  for (const text of [
    'We had to stop the line.',
    'Stop the late delivery',
    'I stopped a transaction.',
    'Do not stop',
    'I wanted to finish the call sooner.',
  ])
    assert(!stopRequest(text), text)
})
test('Final caption fragments compose once, oversized answers stay out, and guided corrections replace the previous answer', () => {
  const turn = (id, text, key) => ({ id, who: 'You', text, final: true, key })
  const lines = mergeTurn(
    [turn('a', 'We checked')],
    [turn('b', 'two stores.'), turn('b', 'two stores.'), { ...turn('b', 'earlier'), final: false }],
  )
  assert.equal(suggest(lines).symptom, 'We checked two stores.')
  assert.equal(
    suggest([turn('a', 'a'.repeat(1200)), turn('b', 'overflow'), turn('c', 'tail')]).symptom,
    '',
  )
  const s = suggest([
    turn('a', 'The evening shift.', 'symptom'),
    turn('b', 'I meant the morning shift.', 'clue'),
  ])
  assert.equal(s.symptom, 'I meant the morning shift.')
  assert.equal(s.clue, '')
})

test('A split correction keeps its final detail in the corrected field until the next prompt', () => {
  const lines = [
    ['Ellis', 'What was happening?'],
    ['You', 'The evening shift.'],
    ['Ellis', 'What did you notice?'],
    ['You', 'Actually, I meant the morning shift.'],
    ['You', 'At two stores.'],
    ['Ellis', 'What tipped you off?'],
    ['You', 'A double count.'],
  ].map(([who, text], i) => ({ who, text, id: String(i), final: true }))
  const draft = suggest(lines)
  assert.equal(draft.symptom, 'Actually, I meant the morning shift. At two stores.')
  assert.equal(draft.clue, 'A double count.')
})

test('Replayed subscription and late unsubscribe cannot duplicate or silence replacement audio', async (t) => {
  const s = setup(t)
  await next()
  const r = s.room
  r.emit('TrackSubscribed', s.audio)
  r.emit('TrackSubscribed', s.audio)
  assert.equal(s.attached, 1)
  const replacement = { ...s.audio }
  r.emit('TrackSubscribed', replacement)
  r.emit('TrackUnsubscribed', s.audio)
  await next()
  assert.equal(s.attached, 2)
  assert.equal(s.removed, 1)
  assert(!s.blocked.includes(true))
  await s.call.resume()
  assert.equal(s.played, 3)
  s.call.stop()
  assert.equal(s.removed, 2)
  assert.equal(s.closed, 1)
})
