import { describe, expect, it } from 'vitest'
import { EXAMPLE_CONFIG, parseConfig } from './config'

function board(categories: number, rows: number) {
  return {
    points: Array.from({ length: rows }, (_, i) => (i + 1) * 100),
    categories: Array.from({ length: categories }, (_, c) => ({
      name: `K${c}`,
      questions: Array.from({ length: rows }, () => ({ question: 'F', answer: 'A' })),
    })),
  }
}
const errorsOf = (value: unknown) => {
  const r = parseConfig(JSON.stringify(value))
  return r.ok ? [] : r.errors
}

describe('parseConfig', () => {
  it('accepts a 5 by 4 and a 3 by 5 board', () => {
    expect(parseConfig(JSON.stringify(board(5, 4))).ok).toBe(true)
    expect(parseConfig(JSON.stringify(board(3, 5))).ok).toBe(true)
  })

  it('accepts the example and fills in the defaults', () => {
    const r = parseConfig(EXAMPLE_CONFIG)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.config.defaultSeconds).toBe(90)
    expect(r.config.categories[0]!.questions[0]).toMatchObject({ type: 'text', seconds: 90 })
    expect(r.config.categories[1]!.questions[0]!.seconds).toBe(120)
    expect(r.config.categories[0]!.questions[1]).toMatchObject({
      type: 'estimate',
      tolerance: 3000,
      unit: 'Einwohner',
    })
  })

  it('uses the default time of the config', () => {
    const r = parseConfig(JSON.stringify({ ...board(2, 1), defaultSeconds: 45 }))
    expect(r.ok && r.config.categories[0]!.questions[0]!.seconds).toBe(45)
  })

  it('rejects text that is not JSON', () => {
    expect(parseConfig('{ nope').ok).toBe(false)
  })

  it('names the path of a missing field', () => {
    const b = board(3, 2) as any
    delete b.categories[2].questions[1].answer
    expect(errorsOf(b)).toEqual(['categories[2].questions[1].answer: fehlt oder ist kein Text'])
  })

  it('rejects an unknown type', () => {
    const b = board(2, 1) as any
    b.categories[0].questions[0].type = 'quiz'
    expect(errorsOf(b)[0]).toContain('categories[0].questions[0].type')
  })

  it('rejects a wrong number of questions', () => {
    const b = board(2, 3) as any
    b.categories[1].questions.pop()
    expect(errorsOf(b)[0]).toContain('categories[1].questions: hat 2 Fragen, erwartet sind 3')
  })

  it('needs a number and a tolerance for estimates', () => {
    const b = board(2, 1) as any
    b.categories[0].questions[0] = { type: 'estimate', question: 'F', answer: '5' }
    expect(errorsOf(b)).toEqual([
      'categories[0].questions[0].answer: muss bei einer Schätzfrage eine Zahl sein',
      'categories[0].questions[0].tolerance: fehlt oder ist nicht grösser als 0',
    ])
    b.categories[0].questions[0] = { type: 'estimate', question: 'F', answer: 5, tolerance: 0 }
    expect(errorsOf(b)[0]).toContain('tolerance')
  })

  it('checks points and times', () => {
    const b = board(2, 2) as any
    b.points = [200, 100]
    expect(errorsOf(b)[0]).toContain('points[1]')
    b.points = []
    expect(errorsOf(b)[0]).toContain('points')
    const c = board(2, 1) as any
    c.defaultSeconds = 0
    expect(errorsOf(c)[0]).toContain('defaultSeconds')
    const d = board(2, 1) as any
    d.categories[0].questions[0].seconds = 1.5
    expect(errorsOf(d)[0]).toContain('questions[0].seconds')
  })

  it('needs 2 to 8 categories', () => {
    expect(errorsOf(board(1, 2))[0]).toContain('categories')
    expect(errorsOf(board(9, 2))[0]).toContain('categories')
    expect(parseConfig(JSON.stringify(board(8, 2))).ok).toBe(true)
  })

  it('warns about unknown fields but accepts them', () => {
    const b = { ...board(2, 1), image: 'x' } as any
    b.categories[0].questions[0].hint = 'y'
    const r = parseConfig(JSON.stringify(b))
    expect(r.ok && r.warnings).toEqual([
      'image: unbekanntes Feld, wird ignoriert',
      'categories[0].questions[0].hint: unbekanntes Feld, wird ignoriert',
    ])
  })
})
