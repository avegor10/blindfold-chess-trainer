import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { TFunc } from '../../i18n/context'
import { tracking } from '../../locales/tracking'
import { applyMove, generateSeries, initPieces, type TrackedPiece } from './logic'
import { questionText } from './phrases'

function play(fen: string, san: string) {
  const chess = new Chess(fen)
  const before = initPieces(chess)
  const after = applyMove(before, chess.move(san))
  return (start: string) => after[before.findIndex((p) => p.start === start)].square
}

/** Seeded generator so failures are reproducible. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 48271) % 2147483647
    return (seed - 1) / 2147483646
  }
}

describe('applyMove', () => {
  const castle = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'

  it('moves both pieces when castling', () => {
    const short = play(castle, 'O-O')
    expect([short('e1'), short('h1')]).toEqual(['g1', 'f1'])
    const long = play(castle.replace(' w ', ' b '), 'O-O-O')
    expect([long('e8'), long('a8')]).toEqual(['c8', 'd8'])
  })

  it('removes captured pieces, including en passant', () => {
    const at = play('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'exd6')
    expect([at('e5'), at('d5')]).toEqual(['d6', null])
    const rook = play(castle, 'Rxa8')
    expect([rook('a1'), rook('a8')]).toEqual(['a8', null])
  })
})

describe('generateSeries', () => {
  it('asks about a piece that moved and is where tracking says', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const length = 3 + (seed % 4)
      const { moves, target, finalFen, startFen } = generateSeries(length, seeded(seed))
      expect(moves).toHaveLength(length)
      expect(target.moves).toBeGreaterThan(0)
      const pieces = moves.reduce(applyMove, initPieces(new Chess(startFen)))
      expect(pieces.find((p) => p.id === target.id)?.square).toBe(target.square)
      const final = new Chess(finalFen)
      for (const piece of pieces) {
        if (!piece.square) continue
        expect(final.get(piece.square as never)).toMatchObject({ type: piece.type, color: piece.color })
      }
      expect(pieces.filter((p) => p.square)).toHaveLength(final.board().flat().filter(Boolean).length)
    }
  })
})

describe('questionText', () => {
  const t =
    (lang: 'en' | 'ru'): TFunc =>
    (key, vars) =>
      Object.entries(vars ?? {}).reduce((text, [k, v]) => text.replace(`{${k}}`, String(v)), tracking[lang][key])
  const piece = (color: 'w' | 'b', type: TrackedPiece['type'], start: string): TrackedPiece => ({
    id: start,
    color,
    type,
    start,
    square: start,
    moves: 1,
  })

  it('agrees in gender in Russian', () => {
    expect(questionText(piece('w', 'b', 'f1'), t('ru'))).toBe('На какой клетке сейчас стоит белый белопольный слон?')
    expect(questionText(piece('w', 'r', 'a1'), t('ru'))).toBe('На какой клетке сейчас стоит белая ладья, начинавшая на a1?')
    expect(questionText(piece('b', 'n', 'g8'), t('ru'))).toBe('На какой клетке сейчас стоит чёрный конь, начинавший на g8?')
    expect(questionText(piece('b', 'p', 'e7'), t('ru'))).toBe('На какой клетке сейчас стоит чёрная пешка, начинавшая на e7?')
  })

  it('names pieces uniquely in English', () => {
    expect(questionText(piece('w', 'b', 'c1'), t('en'))).toBe('Where is the white dark-squared bishop now?')
    expect(questionText(piece('b', 'q', 'd8'), t('en'))).toBe('Where is the black queen now?')
  })

  it('has identical keys in both languages', () => {
    expect(Object.keys(tracking.ru).sort()).toEqual(Object.keys(tracking.en).sort())
  })
})
