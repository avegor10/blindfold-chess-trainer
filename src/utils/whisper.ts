import type { Lang } from '../types'

/** Messages accepted by and received from the Whisper worker. */
export type WhisperRequest =
  | { type: 'load' }
  | { type: 'transcribe'; id: number; audio: Float32Array; lang: Lang }

export type WhisperResponse =
  | { type: 'progress'; progress: number }
  | { type: 'ready' }
  | { type: 'error' }
  | { type: 'result'; id: number; text: string | null }

export const WHISPER_SAMPLE_RATE = 16000

let worker: Worker | null = null
let loading: Promise<void> | null = null
let nextId = 0
const pending = new Map<number, (text: string | null) => void>()
let onProgress: (progress: number) => void = () => {}
let settle: { resolve: () => void; reject: (e: Error) => void } | null = null

function reset() {
  worker?.terminate()
  worker = null
  loading = null
  settle?.reject(new Error('whisper'))
  settle = null
  pending.forEach((done) => done(null))
  pending.clear()
}

/** Starts the worker and downloads the model once; later calls reuse it. */
export function loadWhisper(progress: (value: number) => void): Promise<void> {
  onProgress = progress
  loading ??= new Promise<void>((resolve, reject) => {
    settle = { resolve, reject }
    worker = new Worker(new URL('../workers/whisper.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = reset
    worker.onmessage = ({ data }: MessageEvent<WhisperResponse>) => {
      if (data.type === 'progress') onProgress(data.progress)
      else if (data.type === 'ready') settle?.resolve()
      else if (data.type === 'error') reset()
      else {
        pending.get(data.id)?.(data.text)
        pending.delete(data.id)
      }
    }
    worker.postMessage({ type: 'load' } satisfies WhisperRequest)
  })
  return loading
}

export async function transcribe(audio: Float32Array, lang: Lang): Promise<string> {
  await loading
  const target = worker
  if (!target) throw new Error('whisper')
  const id = ++nextId
  const text = await new Promise<string | null>((resolve) => {
    pending.set(id, resolve)
    target.postMessage({ type: 'transcribe', id, audio, lang } satisfies WhisperRequest, [audio.buffer])
  })
  if (text === null) throw new Error('whisper')
  return text
}

/** Decodes a recording and resamples it to the 16 kHz mono that Whisper expects. */
export async function toWhisperAudio(recording: Blob): Promise<Float32Array> {
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(await recording.arrayBuffer())
    const length = Math.max(1, Math.ceil(decoded.duration * WHISPER_SAMPLE_RATE))
    const offline = new OfflineAudioContext(1, length, WHISPER_SAMPLE_RATE)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    return (await offline.startRendering()).getChannelData(0).slice()
  } finally {
    void context.close()
  }
}
