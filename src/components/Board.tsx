import type { CSSProperties } from 'react'
import { Chessboard, defaultPieces, type PieceRenderObject } from 'react-chessboard'
import type { PlayerColor } from '../types'

export type PieceMode = 'normal' | 'dots' | 'hidden'

export interface BoardProps {
  /** FEN string; omit for an empty board */
  fen?: string
  orientation?: PlayerColor
  pieces?: PieceMode
  /** coordinate labels */
  notation?: boolean
  onSquareClick?: (square: string) => void
  /** enables drag and drop; return true if the move was accepted */
  onDrop?: (from: string, to: string) => boolean
  /** per-square inline styles, keyed by square name */
  highlights?: Record<string, CSSProperties>
}

const Dot = () => (
  <svg viewBox="0 0 45 45" width="100%" height="100%" aria-hidden="true">
    <circle cx="22.5" cy="22.5" r="13" fill="#8b8b8b" stroke="#2b2b2b" strokeWidth="2" />
  </svg>
)

// Fog mode: every piece of both sides renders as the same circle.
const dotPieces: PieceRenderObject = Object.fromEntries(Object.keys(defaultPieces).map((key) => [key, Dot]))

export function Board({
  fen,
  orientation = 'w',
  pieces = 'normal',
  notation = true,
  onSquareClick,
  onDrop,
  highlights,
}: BoardProps) {
  return (
    <div className="aspect-square w-full overflow-hidden rounded-md">
      <Chessboard
        options={{
          position: pieces === 'hidden' || !fen ? {} : fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          pieces: pieces === 'dots' ? dotPieces : defaultPieces,
          showNotation: notation,
          allowDragging: Boolean(onDrop),
          squareStyles: highlights ?? {},
          darkSquareStyle: { backgroundColor: '#b58863' },
          lightSquareStyle: { backgroundColor: '#f0d9b5' },
          onSquareClick: ({ square }) => onSquareClick?.(square),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare && onDrop ? onDrop(sourceSquare, targetSquare) : false,
        }}
      />
    </div>
  )
}
