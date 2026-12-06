// The rules of the hidden minigame, without anything to do with the screen.

export const W = 340
export const H = 420
export const FLOOR = 400
/** Where the animal stays; the world moves towards it. */
export const X = 80
export const RADIUS = 13
export const COLUMN = 46
const STAR_POINTS = 3
const LOOKS = ['wood', 'dice', 'cards'] as const

export type Look = (typeof LOOKS)[number]
export interface Gate {
  x: number
  mid: number
  gap: number
  look: Look
  /** How far the gap drifts up and down. */
  swing: number
  phase: number
  passed: boolean
}
export interface Star {
  x: number
  y: number
}
export interface Flight {
  state: 'ready' | 'run' | 'over'
  y: number
  vy: number
  time: number
  travelled: number
  score: number
  passed: number
  made: number
  nextIn: number
  lastMid: number
  gates: Gate[]
  stars: Star[]
  /** Just collected stars, for the "+3". */
  pops: { x: number; y: number; age: number }[]
}

export const newFlight = (): Flight => ({
  state: 'ready',
  y: H / 2,
  vy: 0,
  time: 0,
  travelled: 0,
  score: 0,
  passed: 0,
  made: 0,
  nextIn: 0,
  lastMid: H / 2,
  gates: [],
  stars: [],
  pops: [],
})

export const midOf = (f: Flight, g: Gate) => g.mid + Math.sin(f.time * 1.8 + g.phase) * g.swing

export function flap(f: Flight) {
  if (f.state === 'over') return
  f.state = 'run'
  f.vy = -330
}

function spawn(f: Flight, random: () => number) {
  const rnd = (a: number, b: number) => a + random() * (b - a)
  const clamp = (v: number, edge: number) => Math.min(FLOOR - edge, Math.max(edge, v))
  f.made++
  const gap = Math.max(112, rnd(135, 165) - f.made * 1.5)
  // From the sixth gate on, some move.
  const swing = f.made > 5 && random() < 0.35 ? rnd(22, 42) : 0
  const mid = clamp(f.lastMid + rnd(-120, 120), gap / 2 + 30 + swing)
  const look = LOOKS[Math.floor(random() * LOOKS.length)]!
  f.gates.push({ x: W + 10, mid, gap, look, swing, phase: rnd(0, 7), passed: false })
  const space = rnd(175, 265)
  // A star now and then, off the easy line.
  if (random() < 0.4) {
    f.stars.push({ x: W + 10 + COLUMN + (space - COLUMN) / 2, y: clamp(mid + rnd(-90, 90), 30) })
  }
  f.lastMid = mid
  f.nextIn = space
}

export function step(f: Flight, dt: number, random: () => number = Math.random) {
  if (f.state !== 'run') return
  f.time += dt
  const speed = Math.min(135 + f.passed * 3, 215)
  f.vy = Math.min(f.vy + 1000 * dt, 430)
  f.y += f.vy * dt
  if (f.y < RADIUS) {
    f.y = RADIUS
    f.vy = 0
  }
  f.travelled += speed * dt
  f.nextIn -= speed * dt
  if (f.nextIn <= 0) spawn(f, random)
  if (f.y + RADIUS > FLOOR) f.state = 'over'
  for (const g of f.gates) {
    g.x -= speed * dt
    if (!g.passed && g.x + COLUMN < X - RADIUS) {
      g.passed = true
      f.passed++
      f.score++
    }
    const mid = midOf(f, g)
    const beside = X + RADIUS > g.x && X - RADIUS < g.x + COLUMN
    if (beside && (f.y - RADIUS < mid - g.gap / 2 || f.y + RADIUS > mid + g.gap / 2)) {
      f.state = 'over'
    }
  }
  f.stars = f.stars.filter((s) => {
    s.x -= speed * dt
    if (Math.hypot(s.x - X, s.y - f.y) >= RADIUS + 12) return s.x > -20
    f.score += STAR_POINTS
    f.pops.push({ x: s.x, y: s.y, age: 0 })
    return false
  })
  for (const p of f.pops) {
    p.age += dt
    p.x -= speed * dt
  }
  f.gates = f.gates.filter((g) => g.x > -COLUMN - 10)
  f.pops = f.pops.filter((p) => p.age < 0.7)
}
