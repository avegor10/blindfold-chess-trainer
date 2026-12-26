import { Chess } from 'chess.js'
import type { Difficulty, EngineMove } from '../types'

/** UI labels them via t('blindfold.level.<id>'). */
export const DIFFICULTIES: Difficulty[] = [
  { id: 1, elo: 400 },
  { id: 2, elo: 600 },
  { id: 3, elo: 800 },
  { id: 4, elo: 1000 },
  { id: 5, elo: 1200 },
  { id: 6, elo: 1500 },
]

export interface EngineProfile {
  /** UCI options, all of them sent before every search. */
  options: Record<string, string | number | boolean>
  /** Arguments of the UCI `go` command. */
  go: string
  /** Chance of playing any legal move without asking the engine. */
  randomChance: number
  /** Chance of playing one of the engine's second-rate MultiPV lines. */
  weakerChance: number
}

function weak(
  skill: number,
  depth: number,
  multiPv: number,
  randomChance: number,
  weakerChance: number,
): EngineProfile {
  return {
    options: { UCI_LimitStrength: false, 'Skill Level': skill, MultiPV: multiPv },
    go: `depth ${depth}`,
    randomChance,
    weakerChance,
  }
}

// The Elo figures are targets, not measurements. UCI_Elo bottoms out around 1320,
// so everything below is weakened by hand.
const PROFILES: Record<number, EngineProfile> = {
  1: weak(0, 1, 6, 0.35, 0.45),
  2: weak(0, 1, 5, 0.2, 0.4),
  3: weak(1, 2, 4, 0.1, 0.35),
  4: weak(2, 4, 3, 0.05, 0.25),
  5: weak(4, 6, 3, 0.02, 0.12),
  6: {
    options: { UCI_LimitStrength: true, UCI_Elo: 1500, 'Skill Level': 20, MultiPV: 1 },
    go: 'movetime 600',
    randomChance: 0,
    weakerChance: 0,
  },
}

export function getProfile(difficultyId: number): EngineProfile {
  return PROFILES[difficultyId] ?? PROFILES[3]
}

export function parseUciMove(uci: string): EngineMove | null {
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(uci)
  if (!match) return null
  const [, from, to, promotion] = match
  return promotion ? { from, to, promotion } : { from, to }
}

export function randomMove(fen: string, rng: () => number = Math.random): EngineMove | null {
  const moves = new Chess(fen).moves({ verbose: true })
  if (moves.length === 0) return null
  const { from, to, promotion } = moves[Math.floor(rng() * moves.length)]
  return promotion ? { from, to, promotion } : { from, to }
}

/**
 * Picks the bot's move from a finished search.
 * `lines` holds the first move of each MultiPV line, best first.
 */
export function chooseMove(
  bestmove: string,
  lines: string[],
  profile: EngineProfile,
  rng: () => number = Math.random,
): EngineMove | null {
  const others = lines.filter((move) => move && move !== bestmove)
  if (others.length > 0 && rng() < profile.weakerChance) {
    const picked = parseUciMove(others[Math.floor(rng() * others.length)])
    if (picked) return picked
  }
  return parseUciMove(bestmove)
}
