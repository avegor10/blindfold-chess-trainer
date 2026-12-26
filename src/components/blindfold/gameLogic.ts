import { Chess, type Move } from 'chess.js'
import type { BlindLevel, PlayerColor } from '../../types'

export type FadeAfter = 5 | 10 | 15
export type ColorChoice = PlayerColor | 'random'

export interface GameSettings {
  color: PlayerColor
  difficulty: number
  level: BlindLevel
  fadeAfter: FadeAfter
}

/** Persisted game. The SAN history is the single source of truth for the position. */
export interface SavedGame {
  id: number
  settings: GameSettings
  moves: string[]
  peeks: number
  resigned: boolean
}

export type ResultKind = 'checkmate' | 'stalemate' | 'repetition' | 'insufficient' | 'fifty' | 'draw' | 'resign'

export interface GameResult {
  kind: ResultKind
  /** null means a draw */
  winner: PlayerColor | null
}

export function resolveColor(choice: ColorChoice, random: () => number = Math.random): PlayerColor {
  if (choice !== 'random') return choice
  return random() < 0.5 ? 'w' : 'b'
}

/** Rebuilds a fresh Chess instance with full history (needed for threefold detection). */
export function replay(moves: readonly string[]): Chess {
  const chess = new Chess()
  for (const san of moves) chess.move(san)
  return chess
}

export function getResult(chess: Chess, resigned: boolean, userColor: PlayerColor): GameResult | null {
  if (chess.isCheckmate()) return { kind: 'checkmate', winner: chess.turn() === 'w' ? 'b' : 'w' }
  if (chess.isStalemate()) return { kind: 'stalemate', winner: null }
  if (chess.isThreefoldRepetition()) return { kind: 'repetition', winner: null }
  if (chess.isInsufficientMaterial()) return { kind: 'insufficient', winner: null }
  if (chess.isDrawByFiftyMoves()) return { kind: 'fifty', winner: null }
  if (chess.isDraw()) return { kind: 'draw', winner: null }
  if (resigned) return { kind: 'resign', winner: userColor === 'w' ? 'b' : 'w' }
  return null
}

/** Number of moves the user has played themselves. */
export function userMoveCount(plies: number, userColor: PlayerColor): number {
  return userColor === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2)
}

/** Board piece mode for the level; null means there is no board at all. */
export function pieceMode(settings: GameSettings, plies: number): 'normal' | 'dots' | 'hidden' | null {
  if (settings.level === 'pure') return null
  if (settings.level === 'fog') return 'dots'
  return Math.floor(plies / 2) < settings.fadeAfter ? 'normal' : 'hidden'
}

/** SAN of the legal move between two squares (promotion auto-queens), or null. */
export function moveFromSquares(moves: readonly string[], from: string, to: string): string | null {
  const move = replay(moves)
    .moves({ verbose: true })
    .find((m) => m.from === from && m.to === to && (!m.promotion || m.promotion === 'q'))
  return move?.san ?? null
}

export function buildPgn(game: SavedGame, botName = 'Stockfish'): string {
  const { color } = game.settings
  const chess = replay(game.moves)
  const result = getResult(chess, game.resigned, color)
  const score = !result ? '*' : result.winner === 'w' ? '1-0' : result.winner === 'b' ? '0-1' : '1/2-1/2'
  const date = new Date(game.id).toISOString().slice(0, 10).replaceAll('-', '.')
  chess.setHeader('Event', 'Blindfold training')
  chess.setHeader('Date', date)
  chess.setHeader('White', color === 'w' ? 'Player' : botName)
  chess.setHeader('Black', color === 'b' ? 'Player' : botName)
  chess.setHeader('Result', score)
  return `${chess.pgn()} ${score}`.replace(/(\s(1-0|0-1|1\/2-1\/2|\*))\1$/, '$1')
}

export function moveLabel(move: Move, ply: number): string {
  return `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '…'} ${move.san}`
}

/** Validates data read from localStorage; returns null for anything unusable. */
export function sanitizeGame(value: unknown): SavedGame | null {
  if (!value || typeof value !== 'object') return null
  const game = value as Partial<SavedGame>
  const s = game.settings
  if (
    typeof game.id !== 'number' ||
    !s ||
    (s.color !== 'w' && s.color !== 'b') ||
    !['fog', 'fade', 'pure'].includes(s.level) ||
    typeof s.difficulty !== 'number' ||
    !Array.isArray(game.moves)
  ) {
    return null
  }
  try {
    replay(game.moves)
  } catch {
    return null
  }
  return { id: game.id, settings: s, moves: game.moves, peeks: Number(game.peeks) || 0, resigned: game.resigned === true }
}
