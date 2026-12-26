import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { Lang } from '../types'
import { describeMove, pieceName } from './describeMove'
import { parseMove, parseSquare } from './moveParser'

const START = new Chess().fen()
// Both sides can castle either way; White has pawn captures and knight moves.
const CASTLE = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1'
const TWO_KNIGHTS = '4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1'
const PROMOTION = '3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1'
// Both the b-pawn and the d3 bishop can take on c4.
const B_CLASH = '4k3/8/8/8/2p5/1P1B4/8/4K3 w - - 0 1'

const san = (input: string | string[], fen = START, lang: Lang = 'en') => {
  const result = parseMove(input, fen, lang)
  return result.status === 'ok' ? result.san : result.status
}
const candidates = (input: string, fen: string) => {
  const result = parseMove(input, fen, 'en')
  return result.status === 'ambiguous' ? [...result.candidates].sort() : result.status
}

describe('typed notation', () => {
  it.each([
    ['e4', 'e4'],
    ['E4', 'e4'],
    ['Nf3', 'Nf3'],
    ['nf3', 'Nf3'],
    ['Nf3!?', 'Nf3'],
    ['e2e4', 'e4'],
    ['g1-f3', 'Nf3'],
    ['Ngf3', 'Nf3'],
    ['Кf3', 'Nf3'],
    ['с3', 'c3'],
  ])('%s -> %s', (input, expected) => expect(san(input)).toBe(expected))

  it.each([
    ['O-O', 'O-O'],
    ['0-0', 'O-O'],
    ['o-o-o', 'O-O-O'],
    ['О-О', 'O-O'],
  ])('castling %s', (input, expected) => expect(san(input, CASTLE)).toBe(expected))

  it('keeps the b-pawn and the bishop apart', () => {
    expect(san('bxc4', B_CLASH)).toBe('bxc4')
    expect(san('Bxc4', B_CLASH)).toBe('Bxc4')
    expect(candidates('bc4', B_CLASH)).toEqual(['Bxc4', 'bxc4'])
  })

  it('handles promotion', () => {
    expect(san('e8=Q', PROMOTION)).toBe('e8=Q+')
    expect(san('e8n', PROMOTION)).toBe('e8=N')
    expect(san('exd8=Q', PROMOTION)).toBe('exd8=Q+')
    expect(candidates('e8', PROMOTION)).toHaveLength(4)
  })

  it('never returns an illegal move', () => {
    for (const input of ['e5', 'Nf4', 'O-O', 'Ke2', 'exd5', 'hello', '']) expect(san(input)).toBe('none')
    expect(parseMove('e4', 'not a fen', 'en').status).toBe('none')
  })
})

describe('English speech', () => {
  it.each([
    ['knight f3', 'Nf3'],
    ['night to f three', 'Nf3'],
    ['horse to eff 3', 'Nf3'],
    ['move a knight to c3', 'Nc3'],
    ['pawn to e for', 'e4'],
    ['e to to e for', 'e4'],
    ['be for', 'b4'],
    ['before', 'b4'],
    ['see three', 'c3'],
    ['knight g one to f three', 'Nf3'],
  ])('%s -> %s', (input, expected) => expect(san(input)).toBe(expected))

  it.each([
    ['castle kingside', 'O-O'],
    ['castles queenside', 'O-O-O'],
    ['long castle', 'O-O-O'],
    ['short castling', 'O-O'],
    ['castle d1', 'Rd1'],
    ['castle f1', 'Rf1'],
  ])('%s -> %s', (input, expected) => expect(san(input, CASTLE)).toBe(expected))

  it('asks which side for a bare "castle"', () => {
    expect(candidates('castle', CASTLE)).toEqual(['O-O', 'O-O-O'])
  })

  it('handles captures, disambiguation and promotion', () => {
    expect(san('bishop takes c4', B_CLASH)).toBe('Bxc4')
    expect(san('be takes see four', B_CLASH)).toBe('bxc4')
    expect(candidates('takes c4', B_CLASH)).toEqual(['Bxc4', 'bxc4'])
    expect(candidates('knight d2', TWO_KNIGHTS)).toEqual(['Nbd2', 'Nfd2'])
    expect(san('knight b to d2', TWO_KNIGHTS)).toBe('Nbd2')
    expect(san('e8 promote to queen', PROMOTION)).toBe('e8=Q+')
    expect(san('e takes d8 knight', PROMOTION)).toBe('exd8=N')
  })

  it('does not guess past an unknown word', () => {
    expect(san('cone f3')).toBe('none')
  })

  it('uses later alternatives', () => {
    expect(san(['cone f3', 'knight f3'])).toBe('Nf3')
  })
})

describe('Russian speech', () => {
  it.each([
    ['конь эф 3', 'Nf3'],
    ['конь на ф3', 'Nf3'],
    ['лошадь f3', 'Nf3'],
    ['конь це три', 'Nc3'],
    ['конь цэ3', 'Nc3'],
    ['пешка е четыре', 'e4'],
    ['е2 е4', 'e4'],
    ['с g1 на f3', 'Nf3'],
    ['аш три', 'h3'],
    ['эйч 3', 'h3'],
    ['жэ три', 'g3'],
    ['дэ четыре', 'd4'],
    ['бэ три', 'b3'],
    ['а четыре', 'a4'],
  ])('%s -> %s', (input, expected) => expect(san(input, START, 'ru')).toBe(expected))

  it.each([
    ['рокировка короткая', 'O-O'],
    ['длинная рокировка', 'O-O-O'],
    ['рокировка в сторону ферзя', 'O-O-O'],
    ['рокировка в сторону короля', 'O-O'],
    ['тура эф один', 'Rf1'],
  ])('%s -> %s', (input, expected) => expect(san(input, CASTLE, 'ru')).toBe(expected))

  it.each(['слон бьёт ц4', 'офицер берет це четыре', 'слон взять с4'])('%s', (input) => {
    expect(san(input, B_CLASH, 'ru')).toBe('Bxc4')
  })

  it('handles promotion', () => {
    expect(san('е8 превращение в ферзя', PROMOTION, 'ru')).toBe('e8=Q+')
    expect(san('пешка бьёт дэ восемь конь', PROMOTION, 'ru')).toBe('exd8=N')
  })
})

describe('parseSquare', () => {
  it.each([
    ['c3', 'c3'],
    ['це три', 'c3'],
    ['эф шесть', 'f6'],
    ['на аш восемь', 'h8'],
    ['see three', 'c3'],
    ['be for', 'b4'],
    ['F6.', 'f6'],
  ])('%s -> %s', (input, expected) => expect(parseSquare(input, 'en')).toBe(expected))

  it('returns null when there is no square', () => {
    expect(parseSquare('белая', 'ru')).toBeNull()
  })
})

describe('describeMove', () => {
  it('reads moves in both languages', () => {
    const chess = new Chess()
    const move = chess.move('Nf3')
    expect(describeMove(move, 'en')).toBe('knight to f3')
    expect(describeMove(move, 'ru')).toBe('конь на эф 3')
    expect(pieceName('b', 'ru')).toBe('слон')
  })

  it.each(['en', 'ru'] as const)('round-trips through the parser (%s)', (lang) => {
    for (const fen of [START, CASTLE, TWO_KNIGHTS, PROMOTION, B_CLASH]) {
      for (const move of new Chess(fen).moves({ verbose: true })) {
        expect(san(describeMove(move, lang), fen, lang), describeMove(move, lang)).toBe(move.san)
      }
    }
  })
})
