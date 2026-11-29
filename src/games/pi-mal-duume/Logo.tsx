import type { LogoProps } from '../../core/game'

/** A big π between two stacks of betting chips. */
export function PimalLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="6 6 108 78" aria-hidden="true">
      <g stroke="#33291c" strokeWidth="3" strokeLinejoin="round">
        <g fill="#4f86a8">
          <ellipse cx="24" cy="74" rx="15" ry="6" />
          <ellipse cx="24" cy="66" rx="15" ry="6" />
          <ellipse cx="24" cy="58" rx="15" ry="6" />
        </g>
        <g fill="#b0432b">
          <ellipse cx="96" cy="74" rx="15" ry="6" />
          <ellipse cx="96" cy="66" rx="15" ry="6" />
        </g>
        <path
          d="M34 22Q40 13 52 13H92V25H80V57Q80 65 87 64L89 74Q68 80 68 60V25H55V76H43V25Q39 26 40 31L31 29Z"
          fill="#fffdf6"
        />
        <circle cx="96" cy="43" r="12" fill="#f2c14e" />
        <circle cx="96" cy="43" r="5" fill="none" strokeWidth="2.5" />
      </g>
    </svg>
  )
}
