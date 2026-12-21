/**
 * The game config of Quizbrett: a JSON text with all questions. The app has no
 * questions of its own. Every error names the path of the faulty value.
 */

export type QuestionType = 'text' | 'estimate' | 'challenge'

export interface Question {
  type: QuestionType
  question: string
  /** A text for text questions and challenges, the right number for estimates. */
  answer: string | number
  /** Estimates only: the window around the right number. */
  tolerance?: number
  unit?: string
  /** Thinking time, with the default already applied. */
  seconds: number
  /** For the gamemaster only. */
  note?: string
}

export interface Category {
  name: string
  questions: Question[]
}

export interface Config {
  title: string
  defaultSeconds: number
  points: number[]
  categories: Category[]
}

export type ParseResult =
  | { ok: true; config: Config; warnings: string[] }
  | { ok: false; errors: string[] }

export const DEFAULT_SECONDS = 90
export const MAX_CATEGORIES = 8
export const MIN_CATEGORIES = 2
export const MAX_ROWS = 10

const TYPES: readonly QuestionType[] = ['text', 'estimate', 'challenge']
const ROOT_KEYS = ['title', 'defaultSeconds', 'points', 'categories']
const CATEGORY_KEYS = ['name', 'questions']
const QUESTION_KEYS = ['type', 'question', 'answer', 'tolerance', 'unit', 'seconds', 'note']

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isSeconds = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

export function parseConfig(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['Kein gültiges JSON. Prüfe Klammern, Kommas und Anführungszeichen.'] }
  }
  const errors: string[] = []
  const warnings: string[] = []
  const fail = (path: string, message: string) => errors.push(`${path}: ${message}`)
  const unknownKeys = (obj: Record<string, unknown>, known: string[], path: string) => {
    for (const key of Object.keys(obj)) {
      if (!known.includes(key)) {
        warnings.push(`${path ? `${path}.` : ''}${key}: unbekanntes Feld, wird ignoriert`)
      }
    }
  }

  if (!isObject(raw)) return { ok: false, errors: ['Die Config muss ein Objekt sein.'] }
  unknownKeys(raw, ROOT_KEYS, '')

  const title = raw.title === undefined ? 'Quizbrett' : raw.title
  if (!isText(title)) fail('title', 'muss ein Text sein')

  let defaultSeconds = DEFAULT_SECONDS
  if (raw.defaultSeconds !== undefined) {
    if (isSeconds(raw.defaultSeconds)) defaultSeconds = raw.defaultSeconds
    else fail('defaultSeconds', 'muss eine positive ganze Zahl sein')
  }

  let points: number[] = []
  if (!Array.isArray(raw.points) || raw.points.length === 0) {
    fail('points', 'fehlt oder ist leer, erwartet wird z. B. [100, 200, 300, 400]')
  } else if (raw.points.length > MAX_ROWS) {
    fail('points', `höchstens ${MAX_ROWS} Stufen`)
  } else {
    raw.points.forEach((p, i) => {
      if (!isNumber(p) || p <= 0) fail(`points[${i}]`, 'muss eine positive Zahl sein')
      else if (i > 0 && p <= (raw.points as number[])[i - 1]!) {
        fail(`points[${i}]`, 'muss grösser sein als die Stufe davor')
      }
    })
    points = raw.points as number[]
  }

  const categories: Category[] = []
  if (!Array.isArray(raw.categories)) {
    fail('categories', 'fehlt oder ist keine Liste')
  } else if (raw.categories.length < MIN_CATEGORIES || raw.categories.length > MAX_CATEGORIES) {
    fail('categories', `braucht ${MIN_CATEGORIES} bis ${MAX_CATEGORIES} Kategorien`)
  } else {
    raw.categories.forEach((cat, ci) => {
      const cpath = `categories[${ci}]`
      if (!isObject(cat)) return fail(cpath, 'muss ein Objekt sein')
      unknownKeys(cat, CATEGORY_KEYS, cpath)
      if (!isText(cat.name)) fail(`${cpath}.name`, 'fehlt oder ist kein Text')
      const questions: Question[] = []
      if (!Array.isArray(cat.questions)) {
        fail(`${cpath}.questions`, 'fehlt oder ist keine Liste')
      } else {
        if (points.length > 0 && cat.questions.length !== points.length) {
          fail(
            `${cpath}.questions`,
            `hat ${cat.questions.length} Fragen, erwartet sind ${points.length} (eine pro Stufe)`,
          )
        }
        cat.questions.forEach((q, qi) => {
          const qpath = `${cpath}.questions[${qi}]`
          if (!isObject(q)) return fail(qpath, 'muss ein Objekt sein')
          unknownKeys(q, QUESTION_KEYS, qpath)
          let type: QuestionType = 'text'
          if (q.type !== undefined) {
            if (TYPES.includes(q.type as QuestionType)) type = q.type as QuestionType
            else fail(`${qpath}.type`, `unbekannt, erlaubt sind ${TYPES.join(', ')}`)
          }
          if (!isText(q.question)) fail(`${qpath}.question`, 'fehlt oder ist kein Text')
          let answer: string | number = ''
          if (type === 'estimate') {
            if (isNumber(q.answer)) answer = q.answer
            else fail(`${qpath}.answer`, 'muss bei einer Schätzfrage eine Zahl sein')
          } else if (isText(q.answer)) {
            answer = q.answer
          } else {
            fail(`${qpath}.answer`, 'fehlt oder ist kein Text')
          }
          let tolerance: number | undefined
          if (type === 'estimate') {
            if (isNumber(q.tolerance) && q.tolerance > 0) tolerance = q.tolerance
            else fail(`${qpath}.tolerance`, 'fehlt oder ist nicht grösser als 0')
          }
          let seconds = defaultSeconds
          if (q.seconds !== undefined) {
            if (isSeconds(q.seconds)) seconds = q.seconds
            else fail(`${qpath}.seconds`, 'muss eine positive ganze Zahl sein')
          }
          for (const key of ['unit', 'note'] as const) {
            if (q[key] !== undefined && typeof q[key] !== 'string') {
              fail(`${qpath}.${key}`, 'muss ein Text sein')
            }
          }
          const question: Question = {
            type,
            question: String(q.question ?? ''),
            answer,
            seconds,
          }
          if (tolerance !== undefined) question.tolerance = tolerance
          if (typeof q.unit === 'string' && q.unit.trim()) question.unit = q.unit.trim()
          if (typeof q.note === 'string' && q.note.trim()) question.note = q.note.trim()
          questions.push(question)
        })
      }
      categories.push({ name: String(cat.name ?? ''), questions })
    })
  }

  if (errors.length > 0) return { ok: false, errors }
  return {
    ok: true,
    warnings,
    config: { title: String(title), defaultSeconds, points, categories },
  }
}

/** A short example, shown in the lobby. */
export const EXAMPLE_CONFIG = `{
  "title": "Spielabend",
  "points": [100, 200],
  "categories": [
    { "name": "Kategorie 1", "questions": [
      { "question": "Fragetext", "answer": "Lösung" },
      { "type": "estimate", "question": "Wie viele …?", "answer": 120000, "tolerance": 3000, "unit": "Einwohner" }
    ] },
    { "name": "Kategorie 2", "questions": [
      { "question": "Fragetext", "answer": "Lösung", "note": "Nur für den Gamemaster", "seconds": 120 },
      { "type": "challenge", "question": "Aufgabe", "answer": "So wird bewertet" }
    ] }
  ]
}`
