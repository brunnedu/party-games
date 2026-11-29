import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pimalQuestionsSql } from '../../scripts/words-sql.ts'
import { QUESTIONS_DE } from '../../src/games/pi-mal-duume/questions.de'

describe('Pi mal Duume questions', () => {
  it('has 300, numbered once each, none asked twice', () => {
    expect(QUESTIONS_DE).toHaveLength(300)
    expect(new Set(QUESTIONS_DE.map((q) => q[0])).size).toBe(300)
    expect(new Set(QUESTIONS_DE.map((q) => q[1])).size).toBe(300)
  })

  it('has a unit, a source and an answer of 0 or more, in Swiss spelling', () => {
    for (const [id, question, unit, answer, article, note] of QUESTIONS_DE) {
      expect(unit && article, `question ${id}`).toBeTruthy()
      expect(answer, `question ${id}`).toBeGreaterThanOrEqual(0)
      expect(answer, `question ${id}`).toBeLessThanOrEqual(1e15)
      expect(`${question} ${unit} ${note ?? ''}`, `question ${id}`).not.toContain('ß')
    }
  })

  it('matches the latest database migration', () => {
    const dir = new URL('../migrations/', import.meta.url)
    const latest = readdirSync(dir)
      .filter((f) => f.endsWith('_pimal_questions.sql'))
      .sort()
      .at(-1)!
    expect(readFileSync(new URL(latest, dir), 'utf8')).toBe(pimalQuestionsSql())
  })

  // The app must not ship the answers.
  it('is imported by no app code', () => {
    const dir = new URL('../../src/', import.meta.url)
    const files = (readdirSync(dir, { recursive: true }) as string[]).filter(
      (f) => /\.tsx?$/.test(f) && !f.includes('.test.'),
    )
    for (const file of files) {
      const text = readFileSync(new URL(file.replaceAll('\\', '/'), dir), 'utf8')
      expect(text, file).not.toMatch(/from '[^']*pi-mal-duume\/questions|from '\.\/questions\.de'.*QUESTIONS_DE/)
      if (file.includes('pi-mal-duume')) expect(text, file).not.toContain("'./questions")
    }
  })
})
