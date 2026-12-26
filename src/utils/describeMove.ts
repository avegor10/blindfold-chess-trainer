import type { Move, PieceSymbol } from 'chess.js'
import type { Lang } from '../types'

const NAMES: Record<Lang, Record<PieceSymbol, string>> = {
  en: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
  ru: { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' },
}

const RU_PROMOTION: Partial<Record<PieceSymbol, string>> = {
  n: 'коня',
  b: 'слона',
  r: 'ладью',
  q: 'ферзя',
}

// Spelled out so that ru-RU voices read the letters correctly.
const RU_FILES: Record<string, string> = {
  a: 'а',
  b: 'бэ',
  c: 'цэ',
  d: 'дэ',
  e: 'е',
  f: 'эф',
  g: 'жэ',
  h: 'аш',
}

/** Lowercase nominative: "bishop" / "слон". */
export function pieceName(piece: PieceSymbol, lang: Lang): string {
  return NAMES[lang][piece]
}

/** Human/TTS friendly move text: "knight to f3" / "конь на эф 3". */
export function describeMove(move: Move, lang: Lang): string {
  const ru = lang === 'ru'
  // "a" alone would be read as the English article
  const file = (f: string) => (ru ? RU_FILES[f] : f === 'a' ? 'A' : f)
  const square = (s: string) => (ru ? `${file(s[0])} ${s[1]}` : `${file(s[0])}${s[1]}`)

  let text: string
  if (move.san.startsWith('O-O-O')) {
    text = ru ? 'длинная рокировка' : 'castles queenside'
  } else if (move.san.startsWith('O-O')) {
    text = ru ? 'короткая рокировка' : 'castles kingside'
  } else {
    const capture = move.captured !== undefined
    const parts: string[] = []
    if (move.piece === 'p') {
      if (capture) parts.push(file(move.from[0]))
    } else {
      parts.push(pieceName(move.piece, lang))
      const hint = /^[KQRBN]([a-h]?)([1-8]?)x?[a-h][1-8]/.exec(move.san)
      if (hint?.[1]) parts.push(file(hint[1]))
      if (hint?.[2]) parts.push(hint[2])
    }
    if (capture) parts.push(ru ? 'бьёт' : 'takes')
    else if (move.piece !== 'p') parts.push(ru ? 'на' : 'to')
    parts.push(square(move.to))
    text = parts.join(' ')
    if (move.promotion) {
      text += ru
        ? `, превращение в ${RU_PROMOTION[move.promotion]}`
        : `, promotes to ${pieceName(move.promotion, lang)}`
    }
  }

  if (move.san.endsWith('#')) text += ru ? ', мат' : ', checkmate'
  else if (move.san.endsWith('+')) text += ru ? ', шах' : ', check'
  return text
}
