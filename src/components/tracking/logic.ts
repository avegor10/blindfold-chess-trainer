import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'

/** A piece whose identity is followed through the moves. */
export interface TrackedPiece {
  id: string
  type: PieceSymbol
  color: Color
  start: string
  /** null once captured */
  square: string | null
  moves: number
}

export interface Series {
  startFen: string
  finalFen: string
  moves: Move[]
  target: TrackedPiece
}

export function initPieces(chess: Chess): TrackedPiece[] {
  return chess
    .board()
    .flat()
    .flatMap((cell) =>
      cell
        ? [{ id: `${cell.color}${cell.type}${cell.square}`, type: cell.type, color: cell.color, start: cell.square, square: cell.square, moves: 0 }]
        : [],
    )
}

/** Returns a new piece list after `move`, handling captures, en passant, castling and promotion. */
export function applyMove(pieces: TrackedPiece[], move: Move): TrackedPiece[] {
  const rank = move.from[1]
  const capturedAt = move.flags.includes('e') ? `${move.to[0]}${rank}` : move.to
  const rook = move.flags.includes('k')
    ? { from: `h${rank}`, to: `f${rank}` }
    : move.flags.includes('q')
      ? { from: `a${rank}`, to: `d${rank}` }
      : null

  return pieces.map((piece) => {
    if (piece.square === null) return piece
    if (piece.color !== move.color) {
      return move.captured && piece.square === capturedAt ? { ...piece, square: null } : piece
    }
    if (piece.square === move.from) {
      return { ...piece, square: move.to, type: move.promotion ?? piece.type, moves: piece.moves + 1 }
    }
    if (rook && piece.square === rook.from) return { ...piece, square: rook.to, moves: piece.moves + 1 }
    return piece
  })
}

function pickWeighted<T>(items: T[], weight: (item: T) => number, rng: () => number): T {
  const weights = items.map(weight)
  let roll = rng() * weights.reduce((sum, w) => sum + w, 0)
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i]
    if (roll < 0) return items[i]
  }
  return items[items.length - 1]
}

/**
 * Random legal series of `length` half-moves from `startFen`, plus one piece to ask about.
 * Moves favour pieces over pawns and pieces already in motion; the target has always moved
 * and is still on the board (preferably away from where it started).
 */
export function generateSeries(length: number, rng: () => number = Math.random, startFen = new Chess().fen()): Series {
  for (let attempt = 0; attempt < 100; attempt++) {
    const chess = new Chess(startFen)
    let pieces = initPieces(chess)
    const moves: Move[] = []

    while (moves.length < length) {
      const legal = chess.moves({ verbose: true })
      if (legal.length === 0) break
      const picked = pickWeighted(
        legal,
        (move) => {
          const mover = pieces.find((p) => p.square === move.from)
          let weight = move.piece === 'p' ? 1 : move.piece === 'k' ? 0.5 : 2
          if (mover && mover.moves > 0) weight *= 2
          if (move.captured) weight *= 1.5
          // Spread the weight of a piece type over its many moves.
          return weight / Math.sqrt(legal.filter((m) => m.from === move.from).length)
        },
        rng,
      )
      const played = chess.move({ from: picked.from, to: picked.to, promotion: picked.promotion })
      moves.push(played)
      pieces = applyMove(pieces, played)
    }
    if (moves.length < length) continue

    const moved = pieces.filter((p) => p.square !== null && p.moves > 0)
    const away = moved.filter((p) => p.square !== p.start)
    const candidates = away.length > 0 ? away : moved
    if (candidates.length === 0) continue
    const target = pickWeighted(candidates, (p) => p.moves * p.moves * (p.type === 'p' ? 1 : 3), rng)
    return { startFen, finalFen: chess.fen(), moves, target }
  }
  throw new Error('Could not generate a move series')
}
