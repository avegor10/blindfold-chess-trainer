import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Lang } from '../types'
import { loadWhisper, toWhisperAudio, transcribe } from '../utils/whisper'

export type VoiceEngine = 'native' | 'whisper'
export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface SpeechChessApi {
  supported: { recognition: boolean; synthesis: boolean }
  engine: VoiceEngine
  setEngine: (engine: VoiceEngine) => void
  modelStatus: ModelStatus
  /** 0..100 while the whisper model downloads */
  progress: number
  listening: boolean
  processing: boolean
  /** localization key, e.g. "voice.error.denied" */
  error: string | null
  start: () => void
  stop: () => void
  ttsEnabled: boolean
  setTtsEnabled: (on: boolean) => void
  speak: (text: string) => void
  cancelSpeech: () => void
}

/* ---------- settings shared by every hook instance ---------- */

interface Store {
  engine: VoiceEngine
  ttsEnabled: boolean
  modelStatus: ModelStatus
  progress: number
}

const ENGINE_KEY = 'bct.voice.engine'
const TTS_KEY = 'bct.voice.tts'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage blocked: the setting lasts for this visit only
  }
}

let store: Store = {
  engine: read(ENGINE_KEY) === 'whisper' ? 'whisper' : 'native',
  ttsEnabled: read(TTS_KEY) !== 'off',
  modelStatus: 'idle',
  progress: 0,
}
const listeners = new Set<() => void>()

function update(patch: Partial<Store>) {
  store = { ...store, ...patch }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getStore = () => store

async function ensureModel() {
  if (store.modelStatus === 'ready') return
  update({ modelStatus: 'loading' })
  try {
    await loadWhisper((progress) => update({ progress }))
    update({ modelStatus: 'ready', progress: 100 })
  } catch (error) {
    update({ modelStatus: 'error', progress: 0 })
    throw error
  }
}

/* ---------- browser speech APIs ---------- */

interface Recognition {
  lang: string
  maxAlternatives: number
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => Recognition

const speechWindow = (typeof window === 'undefined' ? {} : window) as {
  SpeechRecognition?: RecognitionConstructor
  webkitSpeechRecognition?: RecognitionConstructor
}
const NativeRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
const synthesis = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
const canRecord =
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== 'undefined'

interface Session {
  /** finish listening and deliver what was heard */
  stop: () => void
  /** drop everything */
  abort: () => void
}

/** Only one microphone session exists at a time, so speech output can always silence it. */
let activeSession: Session | null = null

interface Callbacks {
  result: (alternatives: string[]) => void
  error: (key: string) => void
  listening: (on: boolean) => void
  processing: (on: boolean) => void
}

const NATIVE_ERRORS: Record<string, string> = {
  'not-allowed': 'voice.error.denied',
  'service-not-allowed': 'voice.error.denied',
  'audio-capture': 'voice.error.nomic',
  'no-speech': 'voice.error.nospeech',
  network: 'voice.error.network',
}

function nativeSession(Constructor: RecognitionConstructor, lang: Lang, on: Callbacks): Session {
  const recognition = new Constructor()
  let aborted = false
  recognition.lang = lang === 'ru' ? 'ru-RU' : 'en-US'
  recognition.maxAlternatives = 5
  recognition.continuous = false
  recognition.interimResults = false
  recognition.onresult = (event) => {
    if (aborted || !event.results.length) return
    const alternatives = Array.from(event.results[0], (a) => a.transcript.trim()).filter(Boolean)
    if (alternatives.length) on.result(alternatives)
  }
  recognition.onerror = (event) => {
    if (!aborted && event.error !== 'aborted') on.error(NATIVE_ERRORS[event.error] ?? 'voice.error.generic')
  }
  recognition.onend = () => on.listening(false)
  recognition.start()
  on.listening(true)
  return {
    stop: () => recognition.stop(),
    abort: () => {
      aborted = true
      recognition.abort()
      on.listening(false)
    },
  }
}

const MAX_RECORDING_MS = 8000
const SILENCE_MS = 1200
const VOLUME_THRESHOLD = 0.02

/** Calls done() after the speaker pauses; returns a cleanup function. */
function watchSilence(stream: MediaStream, done: () => void): () => void {
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  const started = Date.now()
  let lastSound = 0
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    const volume = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length)
    const now = Date.now()
    if (volume > VOLUME_THRESHOLD) lastSound = now
    if (now - started > MAX_RECORDING_MS || (lastSound && now - lastSound > SILENCE_MS)) done()
  }, 100)
  return () => {
    window.clearInterval(timer)
    void context.close()
  }
}

function whisperSession(lang: Lang, on: Callbacks): Session {
  let aborted = false
  let stopRequested = false
  let recorder: MediaRecorder | null = null
  const stop = () => {
    stopRequested = true
    if (recorder?.state === 'recording') recorder.stop()
  }

  // Download in the background while the user speaks.
  const model = ensureModel()
  model.catch(() => {
    if (aborted) return
    on.error('voice.error.model')
    abort()
  })

  function abort() {
    aborted = true
    stop()
    on.listening(false)
    on.processing(false)
  }

  on.listening(true)
  navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    .then((stream) => {
      const release = () => stream.getTracks().forEach((track) => track.stop())
      if (aborted || stopRequested) {
        release()
        on.listening(false)
        return
      }
      const chunks: Blob[] = []
      recorder = new MediaRecorder(stream)
      const unwatch = watchSilence(stream, stop)
      recorder.ondataavailable = (event) => chunks.push(event.data)
      recorder.onstop = async () => {
        unwatch()
        release()
        on.listening(false)
        if (aborted) return
        on.processing(true)
        try {
          await model
          const audio = await toWhisperAudio(new Blob(chunks, { type: recorder?.mimeType }))
          const text = await transcribe(audio, lang)
          if (aborted) return
          if (text) on.result([text])
          else on.error('voice.error.nospeech')
        } catch {
          if (!aborted) on.error(store.modelStatus === 'ready' ? 'voice.error.generic' : 'voice.error.model')
        } finally {
          if (!aborted) on.processing(false)
        }
      }
      recorder.start()
    })
    .catch((error: DOMException) => {
      if (aborted) return
      on.listening(false)
      on.error(error.name === 'NotAllowedError' ? 'voice.error.denied' : 'voice.error.nomic')
    })

  return { stop, abort }
}

function abortListening() {
  activeSession?.abort()
  activeSession = null
}

/** onResult receives recognition alternatives, best first. */
export function useSpeechChess(lang: Lang, onResult?: (alternatives: string[]) => void): SpeechChessApi {
  const settings = useSyncExternalStore(subscribe, getStore, getStore)
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const resultRef = useRef(onResult)
  const session = useRef<Session | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    resultRef.current = onResult
  })

  const cancelSpeech = useCallback(() => synthesis?.cancel(), [])

  const stop = useCallback(() => session.current?.stop(), [])

  const start = useCallback(() => {
    abortListening()
    synthesis?.cancel()
    setError(null)
    setProcessing(false)
    const callbacks: Callbacks = {
      result: (alternatives) => resultRef.current?.(alternatives),
      error: setError,
      listening: setListening,
      processing: setProcessing,
    }
    try {
      if (store.engine === 'whisper') {
        if (!canRecord) return setError('voice.error.unsupported')
        session.current = whisperSession(lang, callbacks)
      } else {
        if (!NativeRecognition) return setError('voice.error.unsupported')
        session.current = nativeSession(NativeRecognition, lang, callbacks)
      }
      activeSession = session.current
    } catch {
      setListening(false)
      setError('voice.error.generic')
    }
  }, [lang])

  const speak = useCallback(
    (text: string) => {
      if (!synthesis || !store.ttsEnabled) return
      abortListening() // never let the microphone hear our own voice
      synthesis.cancel()
      const next = new SpeechSynthesisUtterance(text)
      next.lang = lang === 'ru' ? 'ru-RU' : 'en-US'
      const voices = synthesis.getVoices()
      const voice =
        voices.find((v) => v.lang.replace('_', '-') === next.lang) ?? voices.find((v) => v.lang.startsWith(lang))
      if (voice) next.voice = voice
      next.onend = () => {
        if (utterance.current === next) utterance.current = null
      }
      utterance.current = next
      synthesis.speak(next)
    },
    [lang],
  )

  const setEngine = useCallback((engine: VoiceEngine) => {
    abortListening()
    setError(null)
    write(ENGINE_KEY, engine)
    update({ engine })
    if (engine === 'whisper') ensureModel().catch(() => setError('voice.error.model'))
  }, [])

  const setTtsEnabled = useCallback((on: boolean) => {
    write(TTS_KEY, on ? 'on' : 'off')
    update({ ttsEnabled: on })
    if (!on) synthesis?.cancel()
  }, [])

  // A language switch or unmount ends whatever this instance started.
  useEffect(
    () => () => {
      session.current?.abort()
      session.current = null
      if (utterance.current) synthesis?.cancel()
    },
    [lang],
  )

  return {
    supported: {
      recognition: settings.engine === 'whisper' ? canRecord : !!NativeRecognition,
      synthesis: !!synthesis,
    },
    ...settings,
    setEngine,
    listening,
    processing,
    error,
    start,
    stop,
    setTtsEnabled,
    speak,
    cancelSpeech,
  }
}
