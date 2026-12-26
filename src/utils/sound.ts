import type { Move } from 'chess.js'

export type SoundKind = 'move' | 'capture' | 'check' | 'success' | 'error' | 'end'

interface Tone {
  freq: number
  /** Frequency the tone glides to. */
  to?: number
  type?: OscillatorType
  /** Start offset, seconds. */
  at?: number
  dur: number
  gain: number
}

interface Noise {
  /** Band-pass centre frequency. */
  freq: number
  dur: number
  gain: number
}

const SOUNDS: Record<SoundKind, { tones: Tone[]; noise?: Noise }> = {
  move: {
    tones: [{ freq: 220, to: 140, type: 'triangle', dur: 0.08, gain: 0.25 }],
    noise: { freq: 1800, dur: 0.035, gain: 0.25 },
  },
  capture: {
    tones: [{ freq: 160, to: 80, type: 'square', dur: 0.11, gain: 0.15 }],
    noise: { freq: 900, dur: 0.09, gain: 0.5 },
  },
  check: {
    tones: [
      { freq: 660, type: 'triangle', dur: 0.09, gain: 0.22 },
      { freq: 880, type: 'triangle', at: 0.09, dur: 0.14, gain: 0.22 },
    ],
  },
  success: {
    tones: [
      { freq: 523.25, dur: 0.09, gain: 0.2 },
      { freq: 783.99, at: 0.08, dur: 0.16, gain: 0.2 },
    ],
  },
  error: {
    tones: [{ freq: 180, to: 110, type: 'sawtooth', dur: 0.22, gain: 0.12 }],
  },
  end: {
    tones: [
      { freq: 523.25, type: 'triangle', dur: 0.18, gain: 0.2 },
      { freq: 392, type: 'triangle', at: 0.16, dur: 0.18, gain: 0.2 },
      { freq: 261.63, type: 'triangle', at: 0.32, dur: 0.4, gain: 0.22 },
    ],
  },
}

const MUTE_KEY = 'bct.muted'

let context: AudioContext | null = null
let muted: boolean | null = null

export function isMuted(): boolean {
  if (muted === null) {
    try {
      const stored = localStorage.getItem(MUTE_KEY)
      muted = stored === '1' || stored === 'true'
    } catch {
      muted = false
    }
  }
  return muted
}

export function setMuted(value: boolean): void {
  muted = value
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0')
  } catch {
    // Storage blocked: the setting lasts for this session only.
  }
}

function getContext(): AudioContext | null {
  if (context && context.state !== 'closed') return context
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext
  if (!Ctor) return null
  context = new Ctor()
  return context
}

// Autoplay policy: a context created outside a user gesture stays suspended, and bot moves
// are never gestures. Unlock it on the first interaction with the page.
if (typeof document !== 'undefined') {
  const unlock = () => {
    try {
      if (!isMuted()) getContext()?.resume().catch(() => {})
    } catch {
      // No audio available.
    }
  }
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  document.addEventListener('keydown', unlock, { capture: true, passive: true })
}

function envelope(ctx: AudioContext, start: number, dur: number, peak: number): GainNode {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  gain.connect(ctx.destination)
  return gain
}

function playTone(ctx: AudioContext, now: number, tone: Tone): void {
  const start = now + (tone.at ?? 0)
  const osc = ctx.createOscillator()
  osc.type = tone.type ?? 'sine'
  osc.frequency.setValueAtTime(tone.freq, start)
  if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.dur)
  osc.connect(envelope(ctx, start, tone.dur, tone.gain))
  osc.start(start)
  osc.stop(start + tone.dur + 0.02)
}

function playNoise(ctx: AudioContext, now: number, noise: Noise): void {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * noise.dur), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = noise.freq
  source.connect(filter)
  filter.connect(envelope(ctx, now, noise.dur, noise.gain))
  source.start(now)
}

export function playSound(kind: SoundKind): void {
  if (isMuted()) return
  try {
    const ctx = getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime + 0.01
    const { tones, noise } = SOUNDS[kind]
    for (const tone of tones) playTone(ctx, now, tone)
    if (noise) playNoise(ctx, now, noise)
  } catch {
    // Sound is decoration; never break the game over it.
  }
}

export function playMoveSound(move: Move): void {
  if (/[+#]/.test(move.san)) playSound('check')
  else if (move.captured) playSound('capture')
  else playSound('move')
}
