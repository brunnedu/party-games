import type { LogoProps } from '../../core/game'

/** A head with a note stuck to its forehead. */
export function WerBinIchLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="14 4 72 84" aria-hidden="true">
      <g stroke="#33291c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="50" cy="54" r="30" fill="#fffdf6" />
        <rect x="32" y="9" width="36" height="35" rx="3" fill="#f4d35e" transform="rotate(-7 50 27)" />
        <path d="M43 22c0-9 15-9 14 0-1 6-7 5-7 11" fill="none" strokeWidth="4" />
        <path d="M40 68q10 8 20 0" fill="none" />
      </g>
      <g fill="#33291c">
        <circle cx="51" cy="39" r="2.8" />
        <circle cx="39" cy="55" r="3.5" />
        <circle cx="61" cy="55" r="3.5" />
      </g>
    </svg>
  )
}
