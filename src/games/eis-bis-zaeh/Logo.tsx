import type { LogoProps } from '../../core/game'

/** The cards 1 and 10, with a unicorn horn between them. */
export function ZaehLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="8 2 104 82" aria-hidden="true">
      <g stroke="#33291c" strokeWidth="3" strokeLinejoin="round">
        <rect x="16" y="30" width="36" height="48" rx="6" fill="#8fc1de" transform="rotate(-10 34 54)" />
        <rect x="68" y="30" width="36" height="48" rx="6" fill="#e99bb0" transform="rotate(10 86 54)" />
        <path d="M60 6L74 64H46Z" fill="#fffdf6" />
        <path d="M55.6 24L66.2 31.6M51.8 40L70 52M48.4 54L58 61" fill="none" stroke="#d99a1e" strokeWidth="5" />
        <path d="M60 6L74 64H46Z" fill="none" />
      </g>
      <g
        fill="#33291c"
        fontFamily="Nunito, system-ui, sans-serif"
        fontSize="21"
        fontWeight="800"
        textAnchor="middle"
      >
        <text x="31" y="62" transform="rotate(-10 34 54)">1</text>
        <text x="90" y="62" transform="rotate(10 86 54)">10</text>
      </g>
    </svg>
  )
}
