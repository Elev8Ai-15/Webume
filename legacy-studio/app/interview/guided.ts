import type { Call } from './live-call'
type ASR = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: (v: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void
  onend: () => void
  onerror: (e: { error: string }) => void
  start: () => void
  abort: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => ASR
  webkitSpeechRecognition?: new () => ASR
}
function api() {
  const w = window as SpeechWindow
  return w.SpeechRecognition || w.webkitSpeechRecognition
}
export function supported() {
  return !!(api() && window.speechSynthesis && window.SpeechSynthesisUtterance)
}
export type Guide = Call & { ask: (text: string) => void; listen: () => void }
export function guidedCall(
  set: (v: string) => void,
  answer: (v: string) => void,
  fallback: (v: string) => void,
): Guide {
  const synth = window.speechSynthesis,
    Engine = api()
  let active: ASR | undefined,
    utterance: SpeechSynthesisUtterance | undefined,
    stopped = false,
    paused = false,
    epoch = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function cancel() {
    epoch++
    clearTimeout(timer)
    active?.abort()
    active = undefined
    if (utterance) synth.cancel()
    utterance = undefined
  }
  function listen() {
    if (!Engine || stopped || paused) return
    cancel()
    const n = epoch
    try {
      const rec = (active = new Engine())
      rec.lang = 'en-US'
      rec.continuous = false
      rec.interimResults = false
      let words = ''
      set('Listening')
      rec.onresult = (e) => {
        if (n === epoch)
          words = Array.from(e.results)
            .filter((x) => x.isFinal)
            .map((x) => x[0].transcript.trim())
            .join(' ')
      }
      rec.onerror = (e) => {
        if (n !== epoch) return
        if (e.error === 'no-speech') return
        cancel()
        fallback(
          e.error === 'not-allowed'
            ? 'Microphone access was denied. Continue by typing.'
            : 'Speech recognition is unavailable. You can still type your answers.',
        )
      }
      rec.onend = () => {
        if (n !== epoch) return
        active = undefined
        if (words) answer(words)
        else set('Tap to speak')
      }
      rec.start()
    } catch {
      cancel()
      fallback('Voice input could not start. Continue by typing.')
    }
  }
  function ask(text: string) {
    if (stopped || paused) return
    cancel()
    const n = epoch
    try {
      set('Ellis is speaking')
      const spoken = text.replace(/\bWebume\b/gi, 'web-oo-may')
      const u = (utterance = new SpeechSynthesisUtterance(spoken))
      u.lang = 'en-US'
      u.rate = 0.96
      const voice = synth
        .getVoices()
        .find((x) => x.lang === 'en-US' && /natural|premium|enhanced/i.test(x.name))
      if (voice) u.voice = voice
      u.onend = () => {
        if (n === epoch) {
          clearTimeout(timer)
          timer = setTimeout(listen, 260)
        }
      }
      const error = () => {
        if (n === epoch) {
          cancel()
          fallback('Spoken prompts are unavailable. Continue by typing.')
        }
      }
      u.onerror = error
      timer = setTimeout(error, 30000)
      synth.speak(u)
    } catch {
      cancel()
      fallback('Voice playback failed. Continue by typing.')
    }
  }
  return {
    ask,
    listen,
    stop() {
      stopped = true
      cancel()
    },
    async mute(on) {
      paused = on
      cancel()
      if (!paused) listen()
    },
    async resume() {
      listen()
    },
  }
}
