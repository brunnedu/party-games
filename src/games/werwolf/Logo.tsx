import type { LogoProps } from '../../core/game'

const INK = '#33291c'

/** A wolf's head in front of the full moon. */
export function WerwolfLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 120 74" aria-hidden="true">
      <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
        <rect x="8" y="4" width="104" height="66" rx="8" fill="#3b4a7a" />
        <circle cx="78" cy="30" r="19" fill="#f6e7a7" />
        <circle cx="86" cy="24" r="3" fill="#e2cf86" strokeWidth="0" />
        <circle cx="72" cy="38" r="2" fill="#e2cf86" strokeWidth="0" />
        <path d="M8 62q22-12 44-2t60-6v10q0 6-6 6H14q-6 0-6-6z" fill="#252c52" />
        <path
          d="M30 22l11 11q5-2 10 0l11-11l-2 24q-2 14-14 18q-12-4-14-18z"
          fill="#5b5d72"
        />
        <path d="M43 58q8 4 16 0l-3 6h-10z" fill="#3e3f50" />
      </g>
      <g fill="#f2c94c" stroke={INK} strokeWidth="1">
        <ellipse cx="41" cy="44" rx="3" ry="2.2" />
        <ellipse cx="57" cy="44" rx="3" ry="2.2" />
      </g>
      <path d="M46 54h6l-3 4z" fill={INK} />
    </svg>
  )
}
