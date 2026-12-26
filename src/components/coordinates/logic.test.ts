import { describe, expect, it } from 'vitest'
import { accuracy, randomSquare, remainingMs, squareShade } from './logic'

describe('coordinates logic', () => {
  it('knows square colours (a1 is dark)', () => {
    expect(squareShade('a1')).toBe('dark')
    expect(squareShade('h1')).toBe('light')
    expect(squareShade('a8')).toBe('light')
    expect(squareShade('h8')).toBe('dark')
    expect(squareShade('f6')).toBe('dark')
    expect(squareShade('e4')).toBe('light')
  })

  it('never repeats the previous square and stays on the board', () => {
    for (let i = 0; i < 200; i++) {
      const square = randomSquare('h8', () => i / 200)
      expect(square).toMatch(/^[a-h][1-8]$/)
      expect(square).not.toBe('h8')
    }
  })

  it('computes remaining time and accuracy', () => {
    expect(remainingMs(1000, 400)).toBe(600)
    expect(remainingMs(1000, 1500)).toBe(0)
    expect(accuracy(0, 0)).toBe(0)
    expect(accuracy(2, 1)).toBe(67)
  })
})
