import { Chess, type Move, type PieceSymbol } from 'chess.js'
import type { Lang } from '../types'

export type ParseResult =
  | { status: 'ok'; san: string }
  | { status: 'ambiguous'; candidates: string[] }
  | { status: 'none' }

type Token =
  | { type: 'piece'; piece: PieceSymbol }
  | { type: 'file'; value: string }
  | { type: 'rank'; value: string }
  | { type: 'square'; value: string }
  | { type: 'capture' }
  | { type: 'promote' }
  | { type: 'unknown' }

const words = (list: string) => new Set(list.split(' '))

const FILES: Record<string, Set<string>> = {
  a: words('a а ay eh эй alpha alfa'),
  b: words('b б бэ бе би be bee bravo'),
  c: words('c с ц цэ це сэ си see sea cee charlie'),
  d: words('d д дэ де ди dee delta'),
  e: words('e е э ee echo'),
  f: words('f ф эф еф ef eff foxtrot'),
  g: words('g ж жэ же джи гэ ге gee jee golf'),
  h: words('h х аш эйч ейч эич aitch haitch age hotel'),
}

const RANKS: Record<string, Set<string>> = {
  1: words('1 one won один одна раз первая первую первой'),
  2: words('2 two too два две вторая вторую второй'),
  3: words('3 three tree три третья третью третьей'),
  4: words('4 four fore четыре четвертая четвертую четвертой'),
  5: words('5 five пять пятая пятую пятой'),
  6: words('6 six sicks шесть шестая шестую шестой'),
  7: words('7 seven семь седьмая седьмую седьмой'),
  8: words('8 eight ate восемь восьмая восьмую восьмой'),
}

const PIECES: [PieceSymbol, RegExp][] = [
  ['n', /^(knights?|night|nite|horse|кон(ь|я|ем|и|ик)|лошад(ь|ью|и|ка|ку|кой))$/],
  ['b', /^(bishops?|слон(а|ом|ы|ик)?|офицер(а|ом)?)$/],
  ['r', /^(rooks?|rock|brook|ладь(я|ю|и|ей|е)|тур(а|у|ой|ы))$/],
  ['q', /^(queens?|ферз(ь|я|ем|ю)|королев(а|у|ой|ы))$/],
  ['k', /^(king|корол(ь|я|ем|ю))$/],
  ['p', /^(pawn|pond|пешк(а|у|ой|и)|пешечка)$/],
]

const CAPTURE = words(
  'takes take taking took captures capture captured x бьет бью бить берет беру берем взять взял взяла возьмет съесть съем ест съедает рубит рублю забирает забираю икс',
)
const PROMOTE = /^(=|promot(e|es|ed|ing|ion)|equals?|превра\S*)$/
const FILLER = words(
  'to the move moves moving from on onto goes go i play please and a an of at then square check mate checkmate en passant ' +
    'на в во с со ход хожу пойти идет ходит пошел ставлю и поле клетку клетка шах мат объявляю пожалуйста проходе',
)

function splitWords(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replaceAll('=', ' = ')
    .replace(/(\p{L})(\d)/gu, '$1 $2')
    .replace(/(\d)(\p{L})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}=]+/u)
    .filter(Boolean)
}

const lookup = (table: Record<string, Set<string>>, word: string) =>
  Object.keys(table).find((key) => table[key].has(word))

const isSquareStart = (list: string[], i: number) =>
  i + 1 < list.length && lookup(FILES, list[i]) !== undefined && lookup(RANKS, list[i + 1]) !== undefined

function tokenize(list: string[]): Token[] {
  const raw: Token[] = []
  const push = (token: Token) => raw.push(token)

  list.forEach((word, i) => {
    const afterFile = raw.at(-1)?.type === 'file'
    // "b to" / "e for" are b2 / e4, unless a square follows ("knight b to d2")
    if (afterFile && (word === 'to' || word === 'for') && !isSquareStart(list, i + 1)) {
      return push({ type: 'rank', value: word === 'to' ? '2' : '4' })
    }
    if (word === 'before') {
      push({ type: 'file', value: 'b' })
      return push({ type: 'rank', value: '4' })
    }
    const next = list[i + 1]
    // English article "a knight", Russian preposition "с g1"
    if (word === 'a' && next && PIECES.some(([, re]) => re.test(next))) return
    if (word === 'с' && isSquareStart(list, i + 1)) return

    const piece = PIECES.find(([, re]) => re.test(word))
    if (piece) return push({ type: 'piece', piece: piece[0] })
    if (CAPTURE.has(word)) return push({ type: 'capture' })
    if (PROMOTE.test(word)) return push({ type: 'promote' })
    const rank = lookup(RANKS, word)
    if (rank) return push({ type: 'rank', value: rank })
    const file = lookup(FILES, word)
    // "с" on its own is a preposition unless a rank or a move continues it
    if (file && !(word === 'с' && next !== undefined && !lookup(RANKS, next) && !CAPTURE.has(next))) {
      return push({ type: 'file', value: file })
    }
    if (FILLER.has(word) || word === 'с') return
    push({ type: 'unknown' })
  })

  const tokens: Token[] = []
  for (let i = 0; i < raw.length; i++) {
    const current = raw[i]
    const next = raw[i + 1]
    if (current.type === 'file' && next?.type === 'rank') {
      tokens.push({ type: 'square', value: current.value + next.value })
      i++
    } else {
      tokens.push(current)
    }
  }
  return tokens
}

const unique = (moves: Move[]) => [...new Set(moves.map((m) => m.san))]

function toResult(moves: Move[]): ParseResult {
  const sans = unique(moves)
  if (sans.length === 0) return { status: 'none' }
  if (sans.length === 1) return { status: 'ok', san: sans[0] }
  return { status: 'ambiguous', candidates: sans }
}

const isShortCastle = (m: Move) => m.san.startsWith('O-O') && !m.san.startsWith('O-O-O')
const isLongCastle = (m: Move) => m.san.startsWith('O-O-O')

/* ---------- typed notation ---------- */

const PIECE_SAN = /^([KQRBN])([a-h])?([1-8])?(x)?([a-h][1-8])(?:=?([QRBNqrbn]))?$/
const PAWN_SAN = /^(?:([a-h])x)?([a-h][1-8])(?:=?([QRBNqrbn]))?$/
const COORDINATES = /^([a-h][1-8])[-x]?([a-h][1-8])(?:=?([qrbn]))?$/
const RUSSIAN_PIECES: Record<string, string> = { кр: 'K', ф: 'Q', л: 'R', с: 'B', к: 'N' }

function normalizeTyped(input: string): string {
  let text = input.trim().replace(/[+#!?.,;]+$/g, '')
  const russian = /^(Кр|КР|кр|К|к|Ф|ф|Л|л|С)(?=[a-hасе]?[1-8]?[xх:]?[a-hасе][1-8])/.exec(text)
  if (russian) text = RUSSIAN_PIECES[russian[1].toLowerCase()] + text.slice(russian[1].length)
  return text
    .replace(/[аА]/g, 'a')
    .replace(/[еЕ]/g, 'e')
    .replace(/[сС]/g, 'c')
    .replace(/[хХ:×]/g, 'x')
}

function pieceMoves(match: RegExpExecArray, moves: Move[]): Move[] {
  const [, piece, file, rank, capture, to, promotion] = match
  return moves.filter(
    (m) =>
      m.piece === piece.toLowerCase() &&
      m.to === to.toLowerCase() &&
      (!file || m.from[0] === file.toLowerCase()) &&
      (!rank || m.from[1] === rank) &&
      (!capture || m.captured) &&
      (promotion ? m.promotion === promotion.toLowerCase() : true),
  )
}

function pawnMoves(file: string | undefined, to: string, promotion: string | undefined, moves: Move[]) {
  return moves.filter(
    (m) =>
      m.piece === 'p' &&
      m.to === to &&
      m.from[0] === (file ?? to[0]) &&
      (!promotion || m.promotion === promotion.toLowerCase()),
  )
}

/** null means "this is not notation", so the spoken-language parser should try. */
function parseNotation(input: string, moves: Move[]): ParseResult | null {
  const trimmed = input.trim()
  if (/^[0OoОо]\s*[-–—]\s*[0OoОо](\s*[-–—]\s*[0OoОо])?[+#!?.]*$|^([0OoОо]){2,3}[+#!?]*$/.test(trimmed)) {
    const long = (trimmed.match(/[0OoОо]/g) ?? []).length === 3
    return toResult(moves.filter(long ? isLongCastle : isShortCastle))
  }
  if (/\s/.test(trimmed)) return null
  const text = normalizeTyped(trimmed)

  const exact = moves.filter((m) => m.san.replace(/[+#]/g, '') === text)
  if (exact.length) return toResult(exact)

  const piece = PIECE_SAN.exec(text)
  if (piece) return toResult(pieceMoves(piece, moves))

  const pawn = PAWN_SAN.exec(text)
  if (pawn) {
    const found = pawnMoves(pawn[1], pawn[2], pawn[3], moves)
    if (found.length) return toResult(found)
  }

  // Sloppy case: collect every reading so "bc4" stays ambiguous between pawn and bishop.
  const lower = text.toLowerCase()
  const coordinates = COORDINATES.exec(lower)
  if (coordinates) {
    const [, from, to, promotion] = coordinates
    return toResult(
      moves.filter((m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion)),
    )
  }
  const loose: Move[] = []
  const loosePawn = /^([a-h])?x?([a-h][1-8])(?:=?([qrbn]))?$/.exec(lower)
  if (loosePawn) loose.push(...pawnMoves(loosePawn[1], loosePawn[2], loosePawn[3], moves))
  const loosePiece = PIECE_SAN.exec(lower.charAt(0).toUpperCase() + lower.slice(1))
  if (loosePiece) loose.push(...pieceMoves(loosePiece, moves))
  return loose.length ? toResult(loose) : null
}

/* ---------- spoken language ---------- */

const CASTLE_WORD = /^(castle|castles|castled|castling|рокир\S*)$/
const LONG_SIDE = /^(long|queen|queens|queenside|длинн\S*|больш\S*|ферз\S*)$/
const SHORT_SIDE = /^(short|king|kings|kingside|коротк\S*|мал(ая|ую|ой)|корол\S*)$/
const ZERO = words('o о oh 0 zero ноль нуль')

function parseSpoken(input: string, moves: Move[]): ParseResult {
  const list = splitWords(input)
  if (list.length === 0) return { status: 'none' }

  if ((list.length === 2 || list.length === 3) && list.every((w) => ZERO.has(w))) {
    return toResult(moves.filter(list.length === 3 ? isLongCastle : isShortCastle))
  }

  let effective = list
  if (list.some((w) => CASTLE_WORD.test(w))) {
    const long = list.some((w) => LONG_SIDE.test(w))
    const short = !long && list.some((w) => SHORT_SIDE.test(w))
    const hasSquare = tokenize(list).some((t) => t.type === 'square')
    if (hasSquare && !long && !short && list.includes('castle')) {
      effective = list.map((w) => (w === 'castle' ? 'rook' : w))
    } else {
      return toResult(
        moves.filter((m) =>
          long ? isLongCastle(m) : short ? isShortCastle(m) : isShortCastle(m) || isLongCastle(m),
        ),
      )
    }
  }

  const tokens = tokenize(effective)
  if (tokens.some((t) => t.type === 'unknown')) return { status: 'none' }

  const squareAt = tokens.flatMap((t, i) => (t.type === 'square' ? [i] : []))
  if (squareAt.length < 1 || squareAt.length > 2) return { status: 'none' }
  const targetAt = squareAt[squareAt.length - 1]
  const squares = squareAt.map((i) => (tokens[i] as { value: string }).value)
  const to = squares[squares.length - 1]
  const from = squares.length === 2 ? squares[0] : undefined

  let piece: PieceSymbol | undefined
  let promotion: PieceSymbol | undefined
  let file: string | undefined
  let rank: string | undefined
  let capture = false
  let promoteWord = false
  const after: PieceSymbol[] = []

  for (const [i, token] of tokens.entries()) {
    if (token.type === 'capture') capture = true
    else if (token.type === 'promote') promoteWord = true
    else if (token.type === 'piece') {
      if (i > targetAt) after.push(token.piece)
      else if (piece && piece !== token.piece) return { status: 'none' }
      else piece = token.piece
    } else if (token.type === 'file' || token.type === 'rank') {
      if (i > targetAt) return { status: 'none' }
      if (token.type === 'file') file = token.value
      else rank = token.value
    }
  }

  if (after.length > 1) return { status: 'none' }
  if (after.length === 1) {
    if (promoteWord || ((to[1] === '8' || to[1] === '1') && (!piece || piece === 'p'))) promotion = after[0]
    else if (!piece) piece = after[0]
    else return { status: 'none' }
  }

  const found = moves.filter((m) => {
    if (m.to !== to) return false
    if (from && m.from !== from) return false
    if (file && m.from[0] !== file) return false
    if (rank && m.from[1] !== rank) return false
    if (capture && !m.captured) return false
    if (promotion && m.promotion !== promotion) return false
    if (promoteWord && !m.promotion) return false
    if (piece) return m.piece === piece
    // A bare square is a pawn move; "takes d5" may be any capturer.
    if (from || capture) return true
    return m.piece === 'p' && m.from[0] === (file ?? to[0])
  })
  return toResult(found)
}

/** Accepts speech alternatives (best first) or typed notation. Only returns legal moves. */
export function parseMove(input: string | string[], fen: string, _lang: Lang): ParseResult {
  // Both vocabularies are always active: recognizers and players mix languages.
  let moves: Move[]
  try {
    moves = new Chess(fen).moves({ verbose: true })
  } catch {
    return { status: 'none' }
  }

  let ambiguous: { status: 'ambiguous'; candidates: string[] } | undefined
  for (const alternative of Array.isArray(input) ? input : [input]) {
    const result = parseNotation(alternative, moves) ?? parseSpoken(alternative, moves)
    if (result.status === 'ok') {
      // A weaker alternative may only narrow down an earlier ambiguity, not replace it.
      if (!ambiguous || ambiguous.candidates.includes(result.san)) return result
    } else if (result.status === 'ambiguous') {
      ambiguous ??= result
    }
  }
  return ambiguous ?? { status: 'none' }
}

/** Returns a square like "c3" from typed or spoken text, else null. */
export function parseSquare(input: string | string[], _lang: Lang): string | null {
  for (const alternative of Array.isArray(input) ? input : [input]) {
    const found = tokenize(splitWords(alternative)).findLast((t) => t.type === 'square')
    if (found?.type === 'square') return found.value
  }
  return null
}
