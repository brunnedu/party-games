const MAX_GUESS = 1e15

/**
 * Reads a typed number, in Swiss style: apostrophes or spaces between
 * thousands, a point or a comma before decimals. Null if it isn't a number the
 * game takes (0 or more, at most 6 decimals).
 */
export function parseGuess(text: string): number | null {
  const plain = text.replace(/[\s’'ʼ]/g, '').replace(',', '.')
  if (!/^(\d+(\.\d{0,6})?|\.\d{1,6})$/.test(plain)) return null
  const value = Number(plain)
  return value <= MAX_GUESS ? value : null
}

/** 1’234’567.5, but years without apostrophes. */
export function formatNumber(value: number, unit = ''): string {
  const [whole = '', decimals] = String(Math.abs(value)).split('.')
  const grouped = unit === 'Jahr' ? whole : whole.replace(/\B(?=(\d{3})+$)/g, '’')
  return `${value < 0 ? '−' : ''}${grouped}${decimals ? `.${decimals}` : ''}`
}

/** +12 or −3, for points won and lost. */
export function formatChange(value: number): string {
  return `${value > 0 ? '+' : ''}${formatNumber(value)}`
}
