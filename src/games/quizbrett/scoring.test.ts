import { describe, expect, it } from 'vitest'
import {
  formatNumber,
  half,
  parseNumber,
  scoreChallenge,
  scoreEstimate,
  scoreText,
} from './scoring'

describe('half', () => {
  it('rounds to 50', () => {
    expect(half(100)).toBe(50)
    expect(half(200)).toBe(100)
    expect(half(300)).toBe(150)
    expect(half(150)).toBe(100)
  })
})

describe('text questions', () => {
  it('gives the picker all points for a right answer', () => {
    expect(scoreText(300, 0, [true, false])).toEqual([300, 0])
  })
  it('gives the other team half points for a right answer', () => {
    expect(scoreText(300, 0, [false, true])).toEqual([0, 150])
  })
  it('lets both score, and neither', () => {
    expect(scoreText(200, 1, [true, true])).toEqual([100, 200])
    expect(scoreText(200, 1, [false, false])).toEqual([0, 0])
  })
})

describe('challenges', () => {
  it('gives each team nothing, half or all points', () => {
    expect(scoreChallenge(400, ['full', 'half'])).toEqual([400, 200])
    expect(scoreChallenge(400, ['none', 'full'])).toEqual([0, 400])
  })
})

describe('estimate questions', () => {
  const run = (a: number | null, b: number | null, picker: 0 | 1 = 0) =>
    scoreEstimate(300, picker, 3000, 120000, [a, b])

  it('both inside: the closer team gets all, the other half', () => {
    const r = run(119000, 121500)
    expect(r.rule).toBe('both')
    expect(r.deltas).toEqual([300, 150])
    expect(run(121500, 119000).deltas).toEqual([150, 300])
  })
  it('only one inside: it gets all, the other nothing', () => {
    const r = run(100000, 122000)
    expect(r.rule).toBe('one')
    expect(r.deltas).toEqual([0, 300])
  })
  it('none inside: the closer team gets half', () => {
    const r = run(100000, 130000)
    expect(r.rule).toBe('none')
    expect(r.deltas).toEqual([0, 150])
  })
  it('a tie goes to the team that picked the field', () => {
    expect(run(119000, 121000, 0).deltas).toEqual([300, 150])
    expect(run(119000, 121000, 1).deltas).toEqual([150, 300])
    expect(run(100000, 140000, 1).deltas).toEqual([0, 150])
  })
  it('counts the edge of the window as inside', () => {
    expect(run(123000, 150000).rule).toBe('one')
  })
  it('treats a missing number as far away', () => {
    expect(run(null, 119000).deltas).toEqual([0, 300])
    expect(run(null, 150000).deltas).toEqual([0, 150])
    expect(run(null, null).deltas).toEqual([0, 0])
  })
})

describe('numbers', () => {
  it('reads what people type', () => {
    expect(parseNumber("120'000")).toBe(120000)
    expect(parseNumber('1 250')).toBe(1250)
    expect(parseNumber('3,5')).toBe(3.5)
    expect(parseNumber('-2.5')).toBe(-2.5)
    expect(parseNumber('etwa 5')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
  it('writes thousands with an apostrophe', () => {
    expect(formatNumber(122758)).toBe("122'758")
    expect(formatNumber(950)).toBe('950')
    expect(formatNumber(1000000)).toBe("1'000'000")
    expect(formatNumber(3.5)).toBe('3.5')
    expect(formatNumber(-1500)).toBe("−1'500")
  })
})
