// Adapted from Elev8Ai-15/elev8-talk components/TalkButton.tsx at 340a097.
// Single microphone, no campaign metadata, lead capture or sales dispatch.
import type { Turn } from '@/domain/interview'
import type { LocalAudioTrack, RemoteTrack, Room } from 'livekit-client'
export type Call = {
  stop: () => void
  mute: (value: boolean) => Promise<void>
  resume: () => Promise<void>
}
export type Sink = {
  state: (s: string) => void
  turn: (t: Turn) => void
  end: (s: string) => void
  blocked: (b: boolean) => void
}
export function liveCall(sink: Sink, sdk = () => import('livekit-client')): Call {
  let room: Room | undefined,
    mic: LocalAudioTrack | undefined,
    closed = false,
    answered = false
  const audioEls = new Map<RemoteTrack, HTMLAudioElement>(),
    controller = new AbortController()
  let timeout: ReturnType<typeof setTimeout>
  function remove(track: RemoteTrack) {
    const audio = audioEls.get(track)
    if (!audio) return
    track.detach?.(audio)
    audio.pause()
    audio.srcObject = null
    audio.remove()
    audioEls.delete(track)
  }
  const stop = () => {
    if (closed) return
    closed = true
    controller.abort()
    clearTimeout(timeout)
    mic?.stop()
    for (const key of audioEls.keys()) remove(key)
    if (room) {
      room.removeAllListeners()
      void room.disconnect().catch(() => {})
    }
  }
  const fail = (reason: string) => {
    if (!closed) {
      stop()
      sink.end(reason)
    }
  }
  async function connect() {
    try {
      sink.state('Checking microphone')
      const { Room, RoomEvent, Track, createLocalAudioTrack } = await sdk()
      if (closed) return
      mic = await createLocalAudioTrack({
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      })
      if (closed) {
        mic.stop()
        return
      }
      sink.state('Calling Ellis')
      timeout = setTimeout(
        () => fail('Ellis did not answer. Try the guided interview or call again later.'),
        30000,
      )
      const res = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'call' },
        body: JSON.stringify({ consent: true }),
        signal: controller.signal,
      })
      const data = (await res.json()) as { token: string; url: string; error?: string }
      if (closed) return
      if (!res.ok) return fail(data.error || 'Could not connect. Try the guided interview.')
      const r = (room = new Room({ adaptiveStream: false, dynacast: true }))
      r.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio || closed || audioEls.has(track)) return
        // A reconnection can replace the track object while retaining its SID.
        // Ignore a late unsubscribe for the previous object.
        for (const prior of audioEls.keys()) if (track.sid && prior.sid === track.sid) remove(prior)
        answered = true
        clearTimeout(timeout)
        const el = track.attach() as HTMLAudioElement
        el.autoplay = true
        document.body.appendChild(el)
        audioEls.set(track, el)
        void el.play().catch(() => {
          if (!closed && audioEls.get(track) === el) sink.blocked(true)
        })
        sink.state('Connected')
      })
      r.on(RoomEvent.TrackUnsubscribed, (track) => {
        remove(track)
      })
      function caption(identity: string, id: string, t: string, final: boolean) {
        const clean = t
          .replace(/<\/?(?:expr|break)\b[^>]*>/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim()
        const isCaller = identity === r.localParticipant.identity
        const text = isCaller
          ? clean
          : clean.replace(/\bweb[\s‐‑–—-]+oo[\s‐‑–—-]+may\b/gi, 'Webume')
        if (text && !closed)
          sink.turn({
            who: isCaller ? 'You' : 'Ellis',
            id,
            text,
            final,
          })
      }
      r.registerTextStreamHandler('lk.transcription', async (reader, participant) => {
        const attrs = reader.info.attributes
        const id = attrs?.['lk.segment_id'] || reader.info.id
        try {
          const text = await reader.readAll()
          if (attrs?.['lk.transcription_final'] !== 'false')
            caption(participant.identity, id, text, true)
        } catch {
          /* Connection interrupted. Keep committed captions. */
        }
      })
      r.on(RoomEvent.TranscriptionReceived, (segments, participant) => {
        if (!participant || closed) return
        for (const seg of segments) caption(participant.identity, seg.id, seg.text, seg.final)
      })
      r.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        if (!answered || closed) return
        const active = speakers[0]
        sink.state(
          !active
            ? 'Listening'
            : active.identity === r.localParticipant.identity
              ? 'Listening'
              : 'Ellis is speaking',
        )
      })
      r.on(RoomEvent.AudioPlaybackStatusChanged, () => sink.blocked(!r.canPlaybackAudio))
      r.on(RoomEvent.Reconnecting, () => sink.state('Reconnecting'))
      r.on(RoomEvent.Reconnected, () => sink.state('Connected'))
      r.on(RoomEvent.ParticipantDisconnected, () => fail('The interviewer left the call.'))
      r.on(RoomEvent.Disconnected, () => fail('The call ended.'))
      await r.connect(data.url, data.token)
      if (closed) {
        await r.disconnect()
        return
      }
      await r.localParticipant.publishTrack(mic, { source: Track.Source.Microphone })
      if (!closed && !answered) sink.state('Waiting for Ellis')
    } catch (e) {
      fail(
        (e as Error).name === 'NotAllowedError'
          ? 'Microphone access was denied. You can continue by typing.'
          : 'The call could not connect. Check your microphone or try the guided interview.',
      )
    }
  }
  void connect()
  return {
    stop,
    async mute(v) {
      if (!mic) throw new Error('Microphone unavailable')
      if (v) await mic.mute()
      else await mic.unmute()
    },
    async resume() {
      await room?.startAudio()
      await Promise.all([...audioEls.values()].map((el) => el.play()))
      sink.blocked(false)
    },
  }
}
