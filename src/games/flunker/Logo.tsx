import type { LogoProps } from '../../core/game'

/** A speech bubble with a question mark, and a second one with a fib behind it. */
export function FlunkerLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="6 6 108 78" aria-hidden="true">
      <g stroke="#33291c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M58 20H100Q108 20 108 28V50Q108 58 100 58H92L96 72L80 58H58Q50 58 50 50V28Q50 20 58 20Z" fill="#f2c14e" />
        <path d="M20 12H62Q70 12 70 20V42Q70 50 62 50H44L28 64L32 50H20Q12 50 12 42V20Q12 12 20 12Z" fill="#fffdf6" />
        <path d="M33 25Q33 19 41 19Q49 19 49 26Q49 31 43 34Q41 35 41 38" fill="none" strokeWidth="4" />
        <circle cx="41" cy="44" r="2.2" fill="#33291c" />
        <path d="M70 39H92M70 46H84" strokeWidth="3" fill="none" />
      </g>
    </svg>
  )
}
