import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEngine, type EngineWorker } from '../hooks/useStockfish'
import { chooseMove, getProfile, randomMove } from './difficulty'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function fakeWorker() {
  const sent: string[] = []
  const worker: EngineWorker = {
    postMessage: (message) => sent.push(message),
    terminate: vi.fn(),
    onmessage: null,
    onerror: null,
  }
  const say = (line: string) => worker.onmessage?.({ data: line } as MessageEvent)
  const boot = () => {
    say('uciok')
    say('readyok')
  }
  return { worker, sent, say, boot }
}

describe('createEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('never resolves a new request with the previous search', async () => {
    const { worker, sent, say, boot } = fakeWorker()
    const engine = createEngine(() => worker)
    boot()
    const first = engine.getMove(START, 6)
    const rejected = expect(first).rejects.toThrow('Superseded')
    const second = engine.getMove(START, 6)
    await rejected
    expect(sent.filter((m) => m.startsWith('go'))).toHaveLength(1)
    expect(sent).toContain('stop')
    say('bestmove a2a3')
    expect(sent.filter((m) => m.startsWith('go'))).toHaveLength(2)
    say('bestmove e2e4 ponder e7e5')
    await vi.advanceTimersByTimeAsync(400)
    await expect(second).resolves.toEqual({ from: 'e2', to: 'e4' })
  })

  it('waits for the handshake and keeps promotions', async () => {
    const { worker, say, boot } = fakeWorker()
    const engine = createEngine(() => worker)
    const move = engine.getMove('8/P6k/8/8/8/8/7K/8 w - - 0 1', 6)
    boot()
    say('bestmove a7a8n')
    await vi.advanceTimersByTimeAsync(400)
    await expect(move).resolves.toEqual({ from: 'a7', to: 'a8', promotion: 'n' })
  })

  it('reports an engine that never starts', async () => {
    const onError = vi.fn()
    const engine = createEngine(() => fakeWorker().worker, { onError })
    const rejected = expect(engine.getMove(START, 6)).rejects.toThrow('did not start')
    await vi.advanceTimersByTimeAsync(300_000)
    await rejected
    expect(onError).toHaveBeenCalledOnce()
    await expect(engine.getMove(START, 6)).rejects.toThrow('did not start')
  })

  it('rejects the pending request on dispose', async () => {
    const { worker, boot } = fakeWorker()
    const engine = createEngine(() => worker)
    boot()
    const rejected = expect(engine.getMove(START, 6)).rejects.toThrow('disposed')
    engine.dispose()
    await rejected
    expect(worker.terminate).toHaveBeenCalled()
  })
})

describe('difficulty', () => {
  it('plays a weaker line when the roll says so', () => {
    const profile = getProfile(1)
    expect(chooseMove('e2e4', ['e2e4', 'a2a3'], profile, () => 0)).toEqual({ from: 'a2', to: 'a3' })
    expect(chooseMove('e2e4', ['e2e4', 'a2a3'], profile, () => 0.99)).toEqual({
      from: 'e2',
      to: 'e4',
    })
  })

  it('has no random move when the game is over', () => {
    expect(randomMove('7k/5KQ1/8/8/8/8/8/8 b - - 0 1')).toBeNull()
  })
})
