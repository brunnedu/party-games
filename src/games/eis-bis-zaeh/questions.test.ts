import { describe, expect, it } from 'vitest'
import { ADULT } from './questions.adult.de'
import { CLASSIC } from './questions.classic.de'
import { QUESTIONS, questionsFor, randomQuestion, type Question } from './questions'

describe('question decks', () => {
  it.each([
    ['classic', CLASSIC],
    ['18+', ADULT],
  ])('has 150 different %s questions with unique numbers', (_, rows) => {
    expect(rows).toHaveLength(150)
    expect(new Set(rows.map((r) => r[0])).size).toBe(150)
    expect(new Set(rows.map((r) => r[1])).size).toBe(150)
  })

  it('fits what the database accepts, in Swiss spelling', () => {
    for (const q of questionsFor('mixed')) {
      expect(q.id).toMatch(/^[ka][0-9]{1,4}$/)
      expect(q.text.length, q.text).toBeLessThanOrEqual(200)
      for (const end of [q.from, q.to]) {
        expect(end.length, end).toBeGreaterThan(0)
        expect(end.length, end).toBeLessThanOrEqual(80)
      }
      expect(`${q.text}${q.from}${q.to}`).not.toContain('ß')
    }
  })

  it('keeps the decks apart, and offers both when mixed', () => {
    expect(questionsFor('classic').every((q) => q.id.startsWith('k'))).toBe(true)
    expect(questionsFor('adult').every((q) => q.id.startsWith('a'))).toBe(true)
    expect(questionsFor('mixed')).toHaveLength(300)
  })
})

describe('random question', () => {
  const [a, b, c] = QUESTIONS.classic as unknown as [Question, Question, Question]
  const first = () => 0

  it('prefers questions that were not played', () => {
    expect(randomQuestion([a, b, c], new Set([a.id, b.id]), undefined, first)).toBe(c)
  })

  it('never shows the same one twice in a row, unless it is the only one', () => {
    expect(randomQuestion([a, b], new Set(), a.id, first)).toBe(b)
    expect(randomQuestion([a, b], new Set([b.id]), a.id, first)).toBe(b)
    expect(randomQuestion([a], new Set(), a.id, first)).toBe(a)
    expect(randomQuestion([], new Set(), undefined, first)).toBeUndefined()
  })
})
