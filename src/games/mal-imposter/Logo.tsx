import type { LogoProps } from '../../core/game'

/** A sheet with lines in several colours, and one that doesn't fit. */
export function MalImposterLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 100 86" aria-hidden="true">
      <rect x="10" y="5" width="76" height="76" rx="7" fill="#fffdf6" stroke="#33291c" strokeWidth="3" />
      <g fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        {/* A house, one line per colour. */}
        <path d="M27 46 46 27 66 45" stroke="#33291c" />
        <path d="M32 44v24h29V43" stroke="#1d4ed8" />
        <path d="M42 68V55h10v13" stroke="#15803d" />
        {/* The imposter's guess. */}
        <path d="M63 23c4-11 19-6 14 3-3 5-9 4-8 11" stroke="#b0432b" />
      </g>
      <circle cx="70" cy="45" r="3" fill="#b0432b" />
    </svg>
  )
}
