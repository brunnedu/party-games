// A line is stored as [x1, y1, x2, y2, …], each from 0 to 1000 across the square
// drawing area, so it looks the same on every screen.

/** Points closer than this to the one before add nothing visible. */
const MIN_STEP = 3
/** Longer lines are thinned out. The database allows twice as many. */
export const MAX_POINTS = 1000

export type Point = readonly [x: number, y: number]

export function toStored(points: readonly Point[]): number[] {
  const clamp = (v: number) => Math.min(1000, Math.max(0, Math.round(v)))
  let kept: Point[] = []
  points.forEach(([x, y], i) => {
    const point: Point = [clamp(x), clamp(y)]
    const previous = kept.at(-1)
    const far = !previous || Math.hypot(point[0] - previous[0], point[1] - previous[1]) >= MIN_STEP
    // The end stays exactly where the finger was lifted.
    if (far || (i === points.length - 1 && String(point) !== String(previous))) kept.push(point)
  })
  // There is no limit on how long a line may be: drop every other point instead.
  while (kept.length > MAX_POINTS) {
    kept = kept.filter((_, i) => i % 2 === 0 || i === kept.length - 1)
  }
  return kept.flat()
}
