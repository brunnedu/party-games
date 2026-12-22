import type { LogoProps } from '../../core/game'

/** A padlock with four coloured dots. */
export function SchlossknackerLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="14 4 72 84" aria-hidden="true">
      <g stroke="#33291c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M33 44V29c0-23 34-23 34 0v6" fill="none" strokeWidth="8" />
        <rect x="20" y="42" width="60" height="42" rx="8" fill="#f4d35e" />
        <circle cx="32" cy="63" r="6" fill="#c0392b" />
        <circle cx="44" cy="63" r="6" fill="#2e6da4" />
        <circle cx="56" cy="63" r="6" fill="#4c8c4a" />
        <circle cx="68" cy="63" r="6" fill="#fffdf6" />
      </g>
    </svg>
  )
}
