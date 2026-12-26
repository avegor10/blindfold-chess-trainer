import type { PlayerColor } from '../../types'

export type SquareShade = 'light' | 'dark'

const FILES = 'abcdefgh'

/** a1 is dark. */
export function squareShade(square: string): SquareShade {
  return (FILES.indexOf(square[0]) + Number(square[1]) - 1) % 2 === 0 ? 'dark' : 'light'
}

/** Uniform random square, never equal to `previous`. */
export function randomSquare(previous?: string, rng: () => number = Math.random): string {
  const all: string[] = []
  for (const file of FILES) {
    for (let rank = 1; rank <= 8; rank++) {
      const square = `${file}${rank}`
      if (square !== previous) all.push(square)
    }
  }
  return all[Math.floor(rng() * all.length)]
}

export function randomColor(rng: () => number = Math.random): PlayerColor {
  return rng() < 0.5 ? 'w' : 'b'
}

/** Time left, derived from an absolute deadline so interval jitter never accumulates. */
export function remainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now)
}

/** Percentage of correct answers, 0 when nothing was answered. */
export function accuracy(score: number, mistakes: number): number {
  const total = score + mistakes
  return total === 0 ? 0 : Math.round((score / total) * 100)
}
