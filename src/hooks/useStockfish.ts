import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { EngineMove } from '../types'
import { chooseMove, getProfile, randomMove, type EngineProfile } from '../utils/difficulty'

export interface StockfishApi {
  ready: boolean
  thinking: boolean
  error: string | null
  /** Resolves with the bot move; rejects if stopped, superseded or the engine failed. */
  getMove: (fen: string, difficultyId: number) => Promise<EngineMove>
  stop: () => void
}

/** The part of `Worker` the engine uses. */
export interface EngineWorker {
  postMessage: (message: string) => void
  terminate: () => void
  onmessage: ((event: MessageEvent) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

export interface EngineEvents {
  onReady?: () => void
  onThinking?: (thinking: boolean) => void
  onError?: (message: string) => void
}

export interface Engine {
  getMove: (fen: string, difficultyId: number) => Promise<EngineMove>
  stop: () => void
  dispose: () => void
}

// covers the first download of the ~1.8 MB engine on a slow connection
const HANDSHAKE_TIMEOUT = 300_000
const SEARCH_TIMEOUT = 20_000
const MIN_DELAY = 400

interface Job {
  fen: string
  profile: EngineProfile
  startedAt: number
  settled: boolean
  resolve: (move: EngineMove) => void
  reject: (error: Error) => void
}

export function createEngine(createWorker: () => EngineWorker, events: EngineEvents = {}): Engine {
  let worker: EngineWorker | null = null
  let failure: Error | null = null
  let disposed = false
  let ready = false
  /** The job the caller is waiting for. */
  let current: Job | null = null
  /** The job whose `go` is unanswered; it may already be cancelled. */
  let searching: Job | null = null
  let lines: string[] = []
  let handshakeTimer: ReturnType<typeof setTimeout> | undefined
  let searchTimer: ReturnType<typeof setTimeout> | undefined
  let delayTimer: ReturnType<typeof setTimeout> | undefined

  const settle = (job: Job, result: EngineMove | Error) => {
    if (job.settled) return
    job.settled = true
    if (current === job) {
      current = null
      events.onThinking?.(false)
    }
    if (result instanceof Error) job.reject(result)
    else job.resolve(result)
  }

  const shutdown = () => {
    clearTimeout(handshakeTimer)
    clearTimeout(searchTimer)
    clearTimeout(delayTimer)
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
    worker = null
    searching = null
  }

  const fail = (message: string) => {
    if (failure || disposed) return
    failure = new Error(message)
    shutdown()
    events.onError?.(message)
    if (current) settle(current, failure)
  }

  /** Answers no sooner than MIN_DELAY after the request, so the bot feels natural. */
  const answer = (job: Job, move: EngineMove | null) => {
    const wait = Math.max(0, MIN_DELAY - (Date.now() - job.startedAt))
    delayTimer = setTimeout(
      () => settle(job, move ?? new Error('No legal move in this position')),
      wait,
    )
  }

  /** Starts the current job once the engine is idle. */
  const pump = () => {
    const job = current
    if (!job || !worker || !ready || searching) return
    let shortcut: EngineMove | null = null
    try {
      // Also validates the FEN, which the engine itself would not survive.
      const random = randomMove(job.fen)
      if (!random) return settle(job, new Error('No legal move in this position'))
      if (Math.random() < job.profile.randomChance) shortcut = random
    } catch (error) {
      return settle(job, error instanceof Error ? error : new Error('Invalid position'))
    }
    if (shortcut) return answer(job, shortcut)

    searching = job
    lines = []
    for (const [name, value] of Object.entries(job.profile.options)) {
      worker.postMessage(`setoption name ${name} value ${value}`)
    }
    worker.postMessage(`position fen ${job.fen}`)
    worker.postMessage(`go ${job.profile.go}`)
    searchTimer = setTimeout(() => fail('The chess engine stopped responding'), SEARCH_TIMEOUT)
  }

  const onLine = (line: string) => {
    if (line === 'uciok') {
      worker?.postMessage('setoption name Hash value 16')
      worker?.postMessage('isready')
    } else if (line === 'readyok') {
      if (ready) return
      ready = true
      clearTimeout(handshakeTimer)
      events.onReady?.()
      pump()
    } else if (line.startsWith('info ')) {
      const move = / pv (\S+)/.exec(line)?.[1]
      if (move) lines[Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1) - 1] = move
    } else if (line.startsWith('bestmove')) {
      const job = searching
      if (!job) return
      searching = null
      clearTimeout(searchTimer)
      // A cancelled search only frees the engine; its result is dropped.
      if (job === current && !job.settled) {
        answer(job, chooseMove(line.split(' ')[1] ?? '', lines, job.profile))
      } else {
        pump()
      }
    }
  }

  const cancel = (reason: string) => {
    const job = current
    if (!job) return
    clearTimeout(delayTimer)
    if (searching === job) worker?.postMessage('stop')
    settle(job, new Error(reason))
  }

  try {
    worker = createWorker()
    worker.onmessage = (event) => {
      if (typeof event.data !== 'string') return
      for (const line of event.data.split('\n')) onLine(line.trim())
    }
    worker.onerror = (event) => {
      event.preventDefault?.()
      fail(event.message || 'The chess engine failed to load')
    }
    handshakeTimer = setTimeout(
      () => fail('The chess engine did not start in time'),
      HANDSHAKE_TIMEOUT,
    )
    worker.postMessage('uci')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The chess engine failed to load'
    // Deferred so that the caller has finished setting up before the callback runs.
    queueMicrotask(() => fail(message))
  }

  return {
    getMove(fen, difficultyId) {
      if (disposed) return Promise.reject(new Error('Engine disposed'))
      if (failure) return Promise.reject(failure)
      cancel('Superseded by a new request')
      return new Promise<EngineMove>((resolve, reject) => {
        current = {
          fen,
          profile: getProfile(difficultyId),
          startedAt: Date.now(),
          settled: false,
          resolve,
          reject,
        }
        events.onThinking?.(true)
        pump()
      })
    },
    stop: () => cancel('Stopped'),
    dispose() {
      cancel('Engine disposed')
      disposed = true
      shutdown()
    },
  }
}

export function useStockfish(): StockfishApi {
  const engineRef = useRef<Engine | null>(null)
  const [ready, setReady] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // A layout effect, so the engine exists before any passive effect asks for a move.
  useLayoutEffect(() => {
    const engine = createEngine(
      () => new Worker(`${import.meta.env.BASE_URL}engine/stockfish.js`),
      { onReady: () => setReady(true), onThinking: setThinking, onError: setError },
    )
    engineRef.current = engine
    return () => {
      engine.dispose()
      engineRef.current = null
      setReady(false)
      setError(null)
    }
  }, [])

  const getMove = useCallback(
    (fen: string, difficultyId: number) =>
      engineRef.current?.getMove(fen, difficultyId) ??
      Promise.reject(new Error('Engine disposed')),
    [],
  )
  const stop = useCallback(() => engineRef.current?.stop(), [])

  return useMemo(
    () => ({ ready, thinking, error, getMove, stop }),
    [ready, thinking, error, getMove, stop],
  )
}
