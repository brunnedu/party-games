/** The points rules of Quizbrett. Pure functions, so they are easy to test. */

export type Pair = [number, number]

/** Half the points, rounded to 50. */
export function half(points: number): number {
  return Math.round(points / 2 / 50) * 50
}

/**
 * A text question: both teams answered in secret. The team that picked the
 * field gets all points for a right answer, the other team half.
 */
export function scoreText(points: number, picker: 0 | 1, right: [boolean, boolean]): Pair {
  const out: Pair = [0, 0]
  for (const team of [0, 1] as const) {
    if (right[team]) out[team] = team === picker ? points : half(points)
  }
  return out
}

export type Grade = 'none' | 'half' | 'full'

/** A challenge: the host gives each team nothing, half or all points. */
export function scoreChallenge(points: number, grades: [Grade, Grade]): Pair {
  const value = (g: Grade) => (g === 'full' ? points : g === 'half' ? half(points) : 0)
  return [value(grades[0]), value(grades[1])]
}

export interface EstimateResult {
  deltas: Pair
  /** Which rule decided; for the screen. */
  rule: 'both' | 'one' | 'none' | 'nobody'
  /** The team that came closer, if any. */
  closer: 0 | 1 | null
  distances: [number | null, number | null]
}

/**
 * An estimate question. Both inside the tolerance: the closer team gets all
 * points and the other half. Only one inside: it gets all, the other nothing.
 * Neither inside: the closer team gets half. A tie goes to the team that
 * picked the field. A team without a number is never inside and never closer.
 */
export function scoreEstimate(
  points: number,
  picker: 0 | 1,
  tolerance: number,
  correct: number,
  answers: [number | null, number | null],
): EstimateResult {
  const dist = answers.map((a) => (a === null ? null : Math.abs(a - correct))) as [
    number | null,
    number | null,
  ]
  const inside = dist.map((d) => d !== null && d <= tolerance) as [boolean, boolean]
  const pickCloser = (): 0 | 1 | null => {
    const [a, b] = dist
    if (a === null && b === null) return null
    if (a === null) return 1
    if (b === null) return 0
    if (a === b) return picker
    return a < b ? 0 : 1
  }
  const closer = pickCloser()
  const out: Pair = [0, 0]
  let rule: EstimateResult['rule'] = 'nobody'
  if (inside[0] && inside[1]) {
    rule = 'both'
    out[closer!] = points
    out[closer === 0 ? 1 : 0] = half(points)
  } else if (inside[0] || inside[1]) {
    rule = 'one'
    out[inside[0] ? 0 : 1] = points
  } else if (closer !== null) {
    rule = 'none'
    out[closer] = half(points)
  }
  return { deltas: out, rule, closer: rule === 'nobody' ? null : closer, distances: dist }
}

/** Reads what a team typed: "120'000", "1 250", "3,5" or "-2.5". */
export function parseNumber(text: string): number | null {
  const cleaned = text
    .trim()
    .replace(/['’\s\u00a0]/g, '')
    .replace(',', '.')
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

/** 122758 becomes 122'758. */
export function formatNumber(n: number): string {
  const [whole, fraction] = String(Math.abs(n)).split('.') as [string, string | undefined]
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "'")
  return `${n < 0 ? '−' : ''}${grouped}${fraction ? `.${fraction}` : ''}`
}
