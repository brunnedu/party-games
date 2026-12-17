import { describe, expect, it } from 'vitest'
import { buildDecks, DEPTHS, questionText } from './questions'

describe('questions', () => {
  it('has 20 different ones per depth, in Swiss spelling', () => {
    const texts = DEPTHS.flat().map((q) => q.text)
    for (const depth of DEPTHS) expect(depth).toHaveLength(20)
    expect(new Set(texts).size).toBe(60)
    for (const text of texts) {
      expect(text).not.toContain('ß')
      expect(text.length, text).toBeLessThanOrEqual(90)
    }
  })

  it('shuffles each depth, fresh questions first', () => {
    const played = DEPTHS[0].slice(0, 15).map((q) => q.id)
    const [light, mid, deep] = buildDecks(played)
    expect(new Set([...light, ...mid, ...deep]).size).toBe(60)
    expect(light.every((id) => id.startsWith('s') && questionText(id))).toBe(true)
    expect(light.slice(0, 5).some((id) => played.includes(id))).toBe(false)
    expect(buildDecks([], () => 0)).not.toEqual(buildDecks([], () => 0.99))
  })
})
