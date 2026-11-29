import { describe, expect, it } from 'vitest'
import { MAX_POINTS, toStored, type Point } from './line'

describe('toStored', () => {
  it('rounds and keeps points on the drawing area', () => {
    expect(toStored([[-20, 10.4], [500.6, 1200]])).toEqual([0, 10, 501, 1000])
  })

  it('keeps a dot, even if the finger trembled', () => {
    expect(toStored([[100, 100]])).toEqual([100, 100])
    expect(toStored([[100, 100], [100, 100]])).toEqual([100, 100])
  })

  it('drops points that add nothing, but keeps the end', () => {
    expect(toStored([[0, 0], [1, 0], [10, 0], [11, 0]])).toEqual([0, 0, 10, 0, 11, 0])
  })

  it('thins out an endless scribble without cutting it short', () => {
    const scribble: Point[] = Array.from({ length: 5001 }, (_, i) => [(i % 2) * 900, i % 997])
    const stored = toStored(scribble)
    expect(stored.length).toBeLessThanOrEqual(MAX_POINTS * 2)
    expect(stored.slice(0, 2)).toEqual([0, 0])
    expect(stored.slice(-2)).toEqual([0, 5000 % 997])
  })
})
