import { describe, expect, it } from 'vitest'
import { CHOICES, encodeAvatar, parseAvatar, randomAvatar, seatAvatar } from './avatar'
import { drawAnimal } from './draw'

// What the database accepts.
const CODE = /^[a-z0-9]{1,16}(\.[a-z0-9]{1,16}){6}$/

describe('avatar codes', () => {
  it('survive the round trip and fit the database', () => {
    for (let i = 0; i < 200; i++) {
      const parts = randomAvatar()
      const code = encodeAvatar(parts)
      expect(code).toMatch(CODE)
      expect(parseAvatar(code)).toEqual(parts)
    }
    expect(parseAvatar(encodeAvatar(seatAvatar(40)))).not.toBeNull()
  })

  it('reject anything unknown', () => {
    for (const bad of [null, '', 'fox', 'frog.1.dots.smile.none.none.none', 'fox.99.dots.smile.none.none.none']) {
      expect(parseAvatar(bad)).toBeNull()
    }
  })

  it('can all be drawn', () => {
    for (const [key, values] of Object.entries(CHOICES)) {
      for (const value of values) {
        const svg = drawAnimal({ ...seatAvatar(1), [key]: value })
        expect(svg, `${key} ${value}`).toContain('<')
        expect(svg, `${key} ${value}`).not.toMatch(/undefined|NaN/)
      }
    }
  })
})
