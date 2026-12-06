import { describe, expect, it } from 'vitest'
import { FLOOR, RADIUS, flap, midOf, newFlight, step, X, COLUMN } from './flappy'

// A repeatable course.
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

describe('the hidden minigame', () => {
  it('waits for the first tap, then ends on the floor', () => {
    const f = newFlight()
    step(f, 1)
    expect(f.state).toBe('ready')
    flap(f)
    for (let i = 0; i < 300; i++) step(f, 1 / 60)
    expect(f.state).toBe('over')
    expect(f.y + RADIUS).toBeGreaterThan(FLOOR)
    flap(f)
    expect(f.state).toBe('over')
  })

  it('can be flown through, counting gates', () => {
    for (const seed of [1, 7, 42, 99]) {
      const random = seeded(seed)
      const f = newFlight()
      flap(f)
      for (let i = 0; i < 60 * 40 && f.state === 'run'; i++) {
        const next = f.gates.find((g) => g.x + COLUMN >= X - RADIUS)
        const target = next ? midOf(f, next) + 22 : 200
        if (f.y > target && f.vy > 0) flap(f)
        step(f, 1 / 60, random)
      }
      expect(f.passed).toBeGreaterThanOrEqual(5)
      expect(f.score).toBeGreaterThanOrEqual(f.passed)
    }
  })
})
