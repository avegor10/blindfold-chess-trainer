import type { TFunc } from '../../i18n/context'
import type { Lang } from '../../types'
import { squareShade } from '../coordinates/logic'
import type { TrackedPiece } from './logic'

const ruLetters: Record<string, string> = { a: 'а', b: 'бэ', c: 'цэ', d: 'дэ', e: 'е', f: 'эф', g: 'жэ', h: 'аш' }

/** Square as it should be read aloud by TTS. */
export function spokenSquare(square: string, lang: Lang): string {
  return lang === 'ru' ? `${ruLetters[square[0]]} ${square[1]}` : `${square[0].toUpperCase()} ${square[1]}`
}

/**
 * Unambiguous name of a tracked piece. Full phrases live in the locale so that Russian
 * gender agreement (белый слон / белая ладья) is always right.
 */
export function pieceLabel(piece: TrackedPiece, t: TFunc, square: string = piece.start): string {
  const { color, type } = piece
  if (type === 'k' || type === 'q') return t(`tracking.piece.${color}.${type}`)
  if (type === 'b') return t(`tracking.bishop.${color}.${squareShade(piece.start)}`)
  const gender = type === 'n' ? 'm' : 'f'
  return t(`tracking.from.${gender}`, { piece: t(`tracking.piece.${color}.${type}`), square })
}

export function questionText(piece: TrackedPiece, t: TFunc, square?: string): string {
  return t('tracking.question', { piece: pieceLabel(piece, t, square) })
}
