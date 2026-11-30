import type { LogoProps } from '../../core/game'
import { GhostShape } from './Ghost'

/** A good and a bad ghost, peeking from behind a third whose kind is open. */
export function GspaengschtliLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 120 74" aria-hidden="true">
      <g transform="translate(2 12) rotate(-10 30 30) scale(0.92)">
        <GhostShape kind="good" />
      </g>
      <g transform="translate(63 12) rotate(10 30 30) scale(0.92)">
        <GhostShape kind="bad" />
      </g>
      <g transform="translate(27 2) scale(1.1)">
        <GhostShape kind={null} />
      </g>
    </svg>
  )
}
