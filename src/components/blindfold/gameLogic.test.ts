import { describe, expect, it } from 'vitest'
import {
  buildPgn,
  getResult,
  moveFromSquares,
  pieceMode,
  replay,
  resolveColor,
  sanitizeGame,
  userMoveCount,
  type GameSettings,
  type SavedGame,
} from './gameLogic'

const settings: GameSettings = { color: 'w', difficulty: 1, level: 'fade', fadeAfter: 5 }
const game = (moves: string[], extra: Partial<SavedGame> = {}): SavedGame => ({
  id: Date.UTC(2026, 0, 2),
  settings,
  moves,
  peeks: 0,
  resigned: false,
  ...extra,
})

describe('blindfold game logic', () => {
  it('detects checkmate and its winner', () => {
    const chess = replay(['f3', 'e5', 'g4', 'Qh4#'])
    expect(getResult(chess, false, 'w')).toEqual({ kind: 'checkmate', winner: 'b' })
  })

  it('detects threefold repetition from the move history', () => {
    const cycle = ['Nf3', 'Nf6', 'Ng1', 'Ng8']
    expect(getResult(replay(cycle), false, 'w')).toBeNull()
    expect(getResult(replay([...cycle, ...cycle]), false, 'w')?.kind).toBe('repetition')
  })

  it('gives the win to the bot on resignation', () => {
    expect(getResult(replay(['e4']), true, 'b')).toEqual({ kind: 'resign', winner: 'w' })
  })

  it('fades pieces after N full moves', () => {
    expect(pieceMode(settings, 9)).toBe('normal')
    expect(pieceMode(settings, 10)).toBe('hidden')
    expect(pieceMode({ ...settings, level: 'fog' }, 30)).toBe('dots')
    expect(pieceMode({ ...settings, level: 'pure' }, 0)).toBeNull()
  })

  it('counts the user’s own moves', () => {
    expect(userMoveCount(1, 'w')).toBe(1)
    expect(userMoveCount(1, 'b')).toBe(0)
    expect(userMoveCount(40, 'b')).toBe(20)
  })

  it('maps squares to SAN and auto-queens', () => {
    expect(moveFromSquares([], 'g1', 'f3')).toBe('Nf3')
    expect(moveFromSquares([], 'e2', 'e5')).toBeNull()
    const moves = ['h4', 'g5', 'hxg5', 'e6', 'g6', 'e5', 'gxh7', 'e4']
    expect(moveFromSquares(moves, 'h7', 'g8')).toBe('hxg8=Q')
  })

  it('resolves the random colour', () => {
    expect(resolveColor('random', () => 0.1)).toBe('w')
    expect(resolveColor('random', () => 0.9)).toBe('b')
    expect(resolveColor('b')).toBe('b')
  })

  it('writes PGN with a single result token', () => {
    const pgn = buildPgn(game(['e4', 'e5'], { resigned: true }))
    expect(pgn).toContain('[Result "0-1"]')
    expect(pgn).toContain('1. e4 e5 0-1')
    expect(pgn).not.toContain('0-1 0-1')
  })

  it('rejects corrupted saved games', () => {
    expect(sanitizeGame(null)).toBeNull()
    expect(sanitizeGame(game(['e5']))).toBeNull()
    expect(sanitizeGame(game(['e4']))?.moves).toEqual(['e4'])
  })
})
