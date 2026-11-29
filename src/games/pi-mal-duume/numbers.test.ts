import { describe, expect, it } from 'vitest'
import { formatChange, formatNumber, parseGuess } from './numbers'

describe('typed numbers', () => {
  it('reads Swiss style', () => {
    expect(parseGuess('1’000’000')).toBe(1000000)
    expect(parseGuess("12'500")).toBe(12500)
    expect(parseGuess(' 3 000 ')).toBe(3000)
    expect(parseGuess('2,5')).toBe(2.5)
    expect(parseGuess('42.195')).toBe(42.195)
    expect(parseGuess('.5')).toBe(0.5)
    expect(parseGuess('7.')).toBe(7)
    expect(parseGuess('0')).toBe(0)
  })

  it('rejects the rest', () => {
    for (const bad of ['', '.', '-3', 'abc', '1.000.000', '1,000,000', '1e5', '0.1234567']) {
      expect(parseGuess(bad), bad).toBeNull()
    }
    expect(parseGuess('1000000000000000')).toBe(1e15)
    expect(parseGuess('1000000000000001')).toBeNull()
  })

  it('groups thousands, except in years', () => {
    expect(formatNumber(299792458, 'Meter')).toBe('299’792’458')
    expect(formatNumber(1232.7, 'Kilometer')).toBe('1’232.7')
    expect(formatNumber(1848, 'Jahr')).toBe('1848')
    expect(formatNumber(0.000001)).toBe('0.000001')
    expect(formatChange(1500)).toBe('+1’500')
    expect(formatChange(-4)).toBe('−4')
    expect(formatChange(0)).toBe('0')
  })
})
