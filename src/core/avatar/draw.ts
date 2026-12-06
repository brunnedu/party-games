// The animal avatars, drawn as SVG. Every value that ends up in the markup is a
// constant from this file: a stored avatar only picks between the keys.

const INK = '#33291c'
const PAPER = '#fffdf6'
const RED = '#b0432b'
const GOLD = '#f0c04a'
const BLUE = '#3a5f8a'
const GREEN = '#5f9c7a'

export type Animal = keyof typeof ANIMALS
export type Eyes = keyof typeof EYES
export type Mouth = keyof typeof MOUTHS
export type Glasses = keyof typeof GLASSES
export type Hat = keyof typeof HATS
export type Neck = keyof typeof NECK

const o = (w = 3.5) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const path = (d: string, fill = 'none', w?: number) => `<path d="${d}" fill="${fill}" ${o(w)}/>`
const circ = (x: number, y: number, r: number, fill: string, w?: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${o(w)}/>`
const ell = (x: number, y: number, rx: number, ry: number, fill: string, w?: number) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${o(w)}/>`
const dot = (x: number, y: number, r: number, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`

/* ---- shared: eyes, mouths, glasses, hats ------------------------------ */

export const EYES = {
  dots: (y: number, d: number) => dot(50 - d, y, 4) + dot(50 + d, y, 4),
  wide: (y: number, d: number) => [-1, 1].map((s) => circ(50 + s * d, y, 7.5, PAPER, 3) + dot(50 + s * d + 1, y + 1, 3.6)).join(''),
  happy: (y: number, d: number) => [-1, 1].map((s) => path(`M${50 + s * d - 5} ${y + 2}Q${50 + s * d} ${y - 6} ${50 + s * d + 5} ${y + 2}`)).join(''),
  wink: (y: number, d: number) => dot(50 - d, y, 4) + path(`M${50 + d - 5} ${y}h10`),
  sleepy: (y: number, d: number) => [-1, 1].map((s) => path(`M${50 + s * d - 5} ${y}Q${50 + s * d} ${y + 5} ${50 + s * d + 5} ${y}`)).join(''),
}
export const MOUTHS = {
  smile: (y: number) => path(`M41 ${y}Q50 ${y + 9} 59 ${y}`),
  grin: (y: number) => path(`M39 ${y - 1}H61Q59 ${y + 13} 50 ${y + 13}T39 ${y - 1}Z`, PAPER, 3),
  tongue: (y: number) => path(`M44 ${y + 2}v5a6 6 0 0 0 12 0v-5`, '#e5707e', 3) + path(`M40 ${y}Q50 ${y + 6} 60 ${y}`),
  oh: (y: number) => ell(50, y + 4, 5, 6.5, '#7e2d1b', 3),
  smirk: (y: number) => path(`M42 ${y + 4}Q54 ${y + 7} 60 ${y - 2}`),
}
export const GLASSES = {
  none: () => '',
  round: (y: number, d: number) => [-1, 1].map((s) => circ(50 + s * d, y, 10, 'none', 3)).join('') + path(`M${50 - d + 10} ${y - 1}h${2 * d - 20}`, 'none', 3),
  shades: (y: number, d: number) => [-1, 1].map((s) => path(`M${50 + s * d - 11} ${y - 6}h22v5a11 9 0 0 1 -22 0z`, INK, 3)).join('') + path(`M${50 - d + 8} ${y - 4}h${2 * d - 16}`, 'none', 3) + path(`M${50 - d - 6} ${y - 2}l5 -2M${50 + d - 6} ${y - 2}l5 -2`, 'none', 0).replace(`stroke="${INK}"`, `stroke="${PAPER}"`).replace('stroke-width="0"', 'stroke-width="2"'),
  monocle: (y: number, d: number) => circ(50 + d, y, 10, 'none', 3) + path(`M${50 + d + 7} ${y + 7}q6 12 2 24`, 'none', 2),
  hearts: (y: number, d: number) => [-1, 1].map((s) => { const x = 50 + s * d; return path(`M${x} ${y + 9}C${x - 18} ${y - 3} ${x - 8} ${y - 13} ${x} ${y - 4}C${x + 8} ${y - 13} ${x + 18} ${y - 3} ${x} ${y + 9}Z`, '#e5707e', 3) }).join(''),
}
// Drawn with the brim on y = 0, centred on x = 50.
export const HATS = {
  none: '',
  party: path('M36 0L50 -30L64 0Z', BLUE) + path('M42 -10L56 -13M39 -3L52 -5', 'none', 3).replace(INK, GOLD) + circ(50, -31, 5, GOLD, 3),
  crown: path('M32 0L30 -22L41 -11L50 -26L59 -11L70 -22L68 0Z', GOLD) + dot(50, -7, 3, RED),
  beanie: path('M28 0Q28 -24 50 -24T72 0Z', RED) + path('M27 -2h46v8h-46z', '#7e2d1b') + circ(50, -27, 6, PAPER, 3),
  cap: path('M30 2Q30 -20 50 -20T70 2Z', GREEN) + path('M66 -2q20 -1 20 7h-24z', GREEN),
  tophat: path('M36 0V-28h28V0Z', INK) + path('M36 -8h28v6h-28z', RED, 2) + path('M25 0h50', 'none', 6),
  wizard: path('M30 0L52 -34L70 0Z', '#5b4a8a') + path('M22 0h56', 'none', 6) + dot(50, -12, 3, GOLD) + dot(56, -22, 2, GOLD),
  bow: path('M66 0L52 -9V9ZM66 0L80 -9V9Z', '#e5707e', 3) + circ(66, 0, 4, '#e5707e', 3),
  flower: [0, 72, 144, 216, 288].map((a) => circ(68 + 7 * Math.cos(a * Math.PI / 180), 2 + 7 * Math.sin(a * Math.PI / 180), 5.5, PAPER, 2.5)).join('') + circ(68, 2, 5, GOLD, 2.5),
  headphones: path('M15 22Q13 -14 50 -14T85 22', 'none', 5) + path('M8 17h11v20h-11zM81 17h11v20h-11z', RED),
}
const hat = (name: Hat, y: number, scale = 1) => `<g transform="translate(50 ${y}) scale(${scale}) translate(-50 0)">${HATS[name]}</g>`

/* ---- Tierli (animal heads) -------------------------------------------- */

const head = (fill: string) => ell(50, 56, 34, 32, fill)
const nose = (y: number, fill = INK) => ell(50, y, 5.5, 4, fill, 1.5)
const pointy = (fill: string, inner: string) =>
  path('M19 46L19 11L44 29Z', fill) + path('M81 46L81 11L56 29Z', fill) +
  path('M25 34V22L35 29Z', inner, 0) + path('M75 34V22L65 29Z', inner, 0)
const roundEars = (fill: string, inner: string, r: number, x: number, y: number) =>
  [x, 100 - x].map((ex) => circ(ex, y, r, fill) + dot(ex, y, r * 0.5, inner)).join('')
const whites = () => circ(36, 52, 7.5, PAPER, 1.5) + circ(64, 52, 7.5, PAPER, 1.5)

// Each draws everything but eyes and mouth, in its own colours.
export const ANIMALS = {
  fox: () => { const c = '#e8863c'; return pointy(c, INK) + path('M50 24C74 24 86 42 86 56C74 62 64 89 50 89S26 62 14 56C14 42 26 24 50 24Z', c) + path('M17 58C30 58 42 60 50 67C58 60 70 58 83 58C72 68 63 87 50 87S28 68 17 58Z', PAPER, 0) + nose(66) },
  cat: () => { const c = '#b5aea5'; return pointy(c, '#e99bb0') + head(c) + path('M45 64h10l-5 5z', '#e5707e', 2.5) + path('M28 66L8 62M28 72L10 76M72 66L92 62M72 72L90 76', 'none', 2) },
  dog: () => { const c = '#d9a866'; return head(c) + path('M24 30C6 28 4 62 14 70C24 74 28 52 32 36Z', '#8a5a30') + path('M76 30C94 28 96 62 86 70C76 74 72 52 68 36Z', '#8a5a30') + ell(50, 72, 17, 13, PAPER, 2.5) + nose(66) },
  bear: () => { const c = '#a9703f'; return roundEars(c, '#dca566', 13, 22, 31) + head(c) + ell(50, 72, 17, 13, '#e8c99b', 3) + nose(66) },
  panda: () => { const c = PAPER; return roundEars(INK, INK, 13, 23, 31) + head(c) + ell(35, 52, 11, 13, INK, 1) + ell(65, 52, 11, 13, INK, 1) + whites() + nose(66) },
  koala: () => { const c = '#a3a9ad'; return roundEars(c, '#f6e3e6', 17, 17, 40) + head(c) + ell(50, 63, 8, 11, INK, 1.5) },
  mouse: () => { const c = '#bdb4ae'; return roundEars(c, '#e99bb0', 18, 19, 28) + head(c) + nose(65, '#e5707e') + path('M34 68L16 66M34 72L18 77M66 68L84 66M66 72L82 77', 'none', 2) },
  bunny: () => { const c = PAPER; return ell(35, 22, 10, 24, c) + ell(65, 22, 10, 24, c) + ell(35, 22, 4, 15, '#e99bb0', 0) + ell(65, 22, 4, 15, '#e99bb0', 0) + head(c) + path('M45 64h10l-5 5z', '#e5707e', 2.5) },
  pig: () => { const c = '#f2a9b4'; return path('M18 44L16 18L40 28Z', c) + path('M82 44L84 18L60 28Z', c) + head(c) + ell(50, 66, 14, 9.5, '#e5808f', 3) + dot(45, 66, 2.8) + dot(55, 66, 2.8) },
  lion: () => { const mane = Array.from({ length: 12 }, (_, i) => circ(50 + 35 * Math.cos(i * Math.PI / 6), 56 + 33 * Math.sin(i * Math.PI / 6), 12, '#b5651d', 3)).join(''); const c = '#f0b952'; return mane + circ(50, 56, 33, c, 3) + roundEars(c, '#b5651d', 9, 26, 30) + ell(50, 72, 15, 11, '#fbe3b0', 2.5) + nose(66) },
  tiger: () => { const c = '#f09a3a'; return roundEars(c, PAPER, 12, 23, 31) + head(c) + path('M50 25v12M39 27l3 9M61 27l-3 9M18 50l11 3M17 62l11 0M82 50l-11 3M83 62l-11 0', 'none', 4) + ell(50, 72, 17, 12, PAPER, 2.5) + nose(66) },
  monkey: () => { const c = '#8a5a3a'; return roundEars(c, '#f0c9a0', 13, 15, 56) + head(c) + path('M50 44C56 34 76 36 76 52C76 58 72 60 74 66C76 82 62 86 50 86S24 82 26 66C28 60 24 58 24 52C24 36 44 34 50 44Z', '#f0c9a0', 2.5) + dot(46, 64, 2.2) + dot(54, 64, 2.2) },
  raccoon: () => { const c = '#9a9490'; return pointy(c, INK) + head(c) + path('M18 48Q34 36 46 50Q50 46 54 50Q66 36 82 48Q80 66 64 64Q54 62 50 56Q46 62 36 64Q20 66 18 48Z', INK, 1) + whites() + ell(50, 73, 15, 12, PAPER, 2.5) + nose(66) },
  sheep: () => { const wool = PAPER; const puffs = ([[24, 38], [36, 26], [50, 22], [64, 26], [76, 38], [80, 56], [74, 74], [26, 74], [20, 56]] as const).map(([x, y]) => circ(x, y, 13, wool, 3)).join(''); return puffs + ell(10, 52, 10, 6, '#e8c9a8') + ell(90, 52, 10, 6, '#e8c9a8') + ell(50, 58, 26, 28, '#f3d9bd') + ([[38, 31], [50, 28], [62, 31]] as const).map(([x, y]) => circ(x, y, 9, wool, 2.5)).join('') + path('M46 65h8l-4 4z', INK, 2) },
  penguin: () => { const c = '#3f4650'; return head(c) + path('M50 40C58 28 78 34 76 54C74 76 62 86 50 86S26 76 24 54C22 34 42 28 50 40Z', PAPER, 2.5) },
  owl: () => { const c = '#a9703f'; return path('M20 44L14 12L42 28Z', c) + path('M80 44L86 12L58 28Z', c) + head(c) + circ(36, 52, 14, '#f0d9b0', 2.5) + circ(64, 52, 14, '#f0d9b0', 2.5) },
  chick: () => { const c = '#f6d34f'; return path('M44 26Q40 8 50 14Q52 4 58 14Q66 12 56 28Z', c) + head(c) + dot(24, 64, 5, '#f09a3a99') + dot(76, 64, 5, '#f09a3a99') },
}
const BIRDS = ['penguin', 'owl', 'chick']
// Birds show the chosen mouth with their beak.
const beak = (mouth: Mouth) => {
  const c = '#f09a3a'
  if (mouth === 'smile') return path('M41 62Q50 58 59 62L50 74Z', c, 3)
  if (mouth === 'smirk') return path('M41 64Q52 57 62 60L50 74Z', c, 3)
  const gap = mouth === 'oh' ? 14 : 10
  return path(`M42 ${66}Q50 ${66 + gap + 6} 58 66Z`, '#7e2d1b', 3) + (mouth === 'tongue' ? ell(50, 74, 4, 5, '#e5707e', 2) : '') + path('M40 64Q50 55 60 64L50 69Z', c, 3)
}

export const NECK = {
  none: '',
  bowtie: path('M50 90L34 82V99ZM50 90L66 82V99Z', RED, 3) + circ(50, 90, 4.5, RED, 3),
  scarf: path('M22 80Q50 98 78 80L80 90Q50 108 20 90Z', GREEN, 3) + path('M62 92l4 14h11l-5 -17z', GREEN, 3),
  medal: path('M36 82L50 94L64 82', 'none', 4).replace(INK, BLUE) + circ(50, 95, 7, GOLD, 3),
  bell: path('M24 80Q50 96 76 80', 'none', 6).replace(INK, RED) + circ(50, 93, 7, GOLD, 3) + path('M45 94h10', 'none', 2),
}

export interface Parts {
  animal: Animal
  eyes: Eyes
  mouth: Mouth
  glasses: Glasses
  hat: Hat
  neck: Neck
}

/** The inside of an <svg> with viewBox "-4 -8 108 108". */
export function drawAnimal(a: Parts): string {
  let mouth: string
  if (BIRDS.includes(a.animal)) mouth = beak(a.mouth)
  else {
    const lower: Partial<Record<Animal, number>> = { pig: 78, koala: 76, fox: 74, monkey: 72 }
    const y = lower[a.animal] ?? 73
    mouth = `<g transform="translate(50 ${y}) scale(.75) translate(-50 ${-y})">${MOUTHS[a.mouth](y)}</g>`
  }
  return (
    ANIMALS[a.animal]() +
    EYES[a.eyes](52, 14) +
    mouth +
    NECK[a.neck] +
    GLASSES[a.glasses](52, 14) +
    hat(a.hat, 29, 0.85)
  )
}
