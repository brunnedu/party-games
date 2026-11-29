// One pen colour per player, told apart on the cream paper. By place in the
// round's drawing order.
export const PEN_COLORS = [
  '#1f1a14', // black
  '#d62828', // red
  '#1d4ed8', // blue
  '#15803d', // green
  '#e8710a', // orange
  '#7e22ce', // purple
  '#0891b2', // turquoise
  '#e0409a', // pink
  '#8b5a2b', // brown
  '#939aa3', // grey
] as const

export function penColor(colorIds: readonly string[], playerId: string): string {
  return PEN_COLORS[colorIds.indexOf(playerId)] ?? PEN_COLORS[0]
}
