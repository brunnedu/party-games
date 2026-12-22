import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { flunkerQuestionsSql } from '../../scripts/words-sql.ts'
import { QUESTIONS_DE } from '../../src/games/flunker/questions.de'
import { createDatabase } from './harness'

describe('Flunker questions', () => {
  it('has at least 60, numbered once each, none asked twice', () => {
    expect(QUESTIONS_DE.length).toBeGreaterThanOrEqual(60)
    expect(new Set(QUESTIONS_DE.map((q) => q[0])).size).toBe(QUESTIONS_DE.length)
    expect(new Set(QUESTIONS_DE.map((q) => q[1])).size).toBe(QUESTIONS_DE.length)
  })

  it('has a blank, a source, three made-up answers and Swiss spelling', () => {
    for (const [id, question, answer, variants, decoys, fact, article] of QUESTIONS_DE) {
      const ctx = `question ${id}`
      expect(question.split('____').length, ctx).toBe(2)
      expect(answer && fact && article, ctx).toBeTruthy()
      expect(decoys.length, ctx).toBeGreaterThanOrEqual(3)
      expect(new Set(decoys).size, ctx).toBe(decoys.length)
      for (const decoy of decoys) {
        expect(decoy.toLowerCase(), ctx).not.toBe(answer.toLowerCase())
        expect(variants.map((v) => v.toLowerCase()), ctx).not.toContain(decoy.toLowerCase())
      }
      for (const text of [question, answer, fact, ...variants, ...decoys]) {
        expect(text, ctx).not.toContain('ß')
        expect(text.length, ctx).toBeLessThanOrEqual(240)
      }
      // A made-up answer must fit in the 40 characters a fake may have.
      for (const text of [answer, ...decoys]) expect(text.length, ctx).toBeLessThanOrEqual(40)
    }
  })

  it('has no made-up answer that the database would turn away as too close', async () => {
    const t = await createDatabase()
    for (const [id, , , , decoys] of QUESTIONS_DE) {
      for (const decoy of decoys) {
        const { rows } = await t.db.query<{ close: boolean }>(
          'select private.flunker_too_close($1, $2) as close',
          [id, decoy],
        )
        expect(rows[0]!.close, `question ${id}: ${decoy}`).toBe(false)
      }
    }
  }, 60_000)

  it('matches the latest database migration', () => {
    const dir = new URL('../migrations/', import.meta.url)
    const latest = readdirSync(dir)
      .filter((f) => f.endsWith('_flunker_questions.sql'))
      .sort()
      .at(-1)!
    expect(readFileSync(new URL(latest, dir), 'utf8')).toBe(flunkerQuestionsSql())
  })

  // The app must not ship the answers.
  it('is imported by no app code', () => {
    const dir = new URL('../../src/', import.meta.url)
    const files = (readdirSync(dir, { recursive: true }) as string[]).filter(
      (f) => /\.tsx?$/.test(f) && !f.includes('.test.'),
    )
    for (const file of files) {
      const text = readFileSync(new URL(file.replaceAll('\\', '/'), dir), 'utf8')
      expect(text, file).not.toMatch(/flunker\/questions/)
      if (file.includes('flunker')) expect(text, file).not.toContain("'./questions")
    }
  })
})
