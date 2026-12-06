// An avatar is stored as a short code: animal.background.eyes.mouth.glasses.hat.neck
import { ANIMALS, EYES, GLASSES, HATS, MOUTHS, NECK, type Parts } from './draw'

export const BACKGROUNDS = [
  '#f2a65a',
  '#a7cf7a',
  '#e99bb0',
  '#c9a77f',
  '#8fc1de',
  '#f4d35e',
  '#c8aee3',
  '#85c2a6',
  '#cfd3c4',
  '#ee9682',
]

export interface AvatarParts extends Parts {
  bg: number
}

/** What can be chosen, in the order the builder shows it. */
export const CHOICES = {
  animal: Object.keys(ANIMALS),
  bg: BACKGROUNDS.map((_, i) => i),
  eyes: Object.keys(EYES),
  mouth: Object.keys(MOUTHS),
  glasses: Object.keys(GLASSES),
  hat: Object.keys(HATS),
  neck: Object.keys(NECK),
} as { [K in keyof AvatarParts]: AvatarParts[K][] }

const ORDER = ['animal', 'bg', 'eyes', 'mouth', 'glasses', 'hat', 'neck'] as const

export const encodeAvatar = (parts: AvatarParts) => ORDER.map((key) => parts[key]).join('.')

/** Null for anything that isn't a code made of known choices. */
export function parseAvatar(code: string | null | undefined): AvatarParts | null {
  const values = code?.split('.')
  if (values?.length !== ORDER.length) return null
  const parts: Record<string, unknown> = {}
  for (const [i, key] of ORDER.entries()) {
    const value = (CHOICES[key] as readonly (string | number)[]).find((c) => String(c) === values[i])
    if (value === undefined) return null
    parts[key] = value
  }
  return parts as unknown as AvatarParts
}

/** For someone without a stored avatar: a plain animal, the same on every phone. */
export function seatAvatar(seat: number): AvatarParts {
  return {
    animal: CHOICES.animal[(seat - 1) % CHOICES.animal.length]!,
    bg: (seat - 1) % BACKGROUNDS.length,
    eyes: 'dots',
    mouth: 'smile',
    glasses: 'none',
    hat: 'none',
    neck: 'none',
  }
}

/** Accessories only now and then, as people would choose them. */
export function randomAvatar(random: () => number = Math.random): AvatarParts {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!
  const some = <T>(list: readonly T[]) => (random() < 0.55 ? list[0]! : pick(list))
  return {
    animal: pick(CHOICES.animal),
    bg: pick(CHOICES.bg),
    eyes: pick(CHOICES.eyes),
    mouth: pick(CHOICES.mouth),
    glasses: some(CHOICES.glasses),
    hat: some(CHOICES.hat),
    neck: some(CHOICES.neck),
  }
}
