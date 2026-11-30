import type { LogoProps } from '../../core/game'

/** Two secret agents' hats and glasses, back to back in two colours. */
export function DoppelagentLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="6 6 108 78" aria-hidden="true">
      {/* Hat */}
      <path
        d="M34 38c1-16 7-26 14-26 4 0 7 4 12 4s8-4 12-4c7 0 13 10 14 26Z"
        fill="#b0432b" stroke="#33291c" strokeWidth="3" strokeLinejoin="round"
      />
      <path
        d="M60 16c5 0 8-4 12-4 7 0 13 10 14 26H60Z"
        fill="#3d6b3a" stroke="#33291c" strokeWidth="3" strokeLinejoin="round"
      />
      <path d="M16 40h88" stroke="#33291c" strokeWidth="8" strokeLinecap="round" />
      {/* Glasses */}
      <path
        d="M30 52h24v8a12 12 0 0 1-24 0Zm36 0h24v8a12 12 0 0 1-24 0Z"
        fill="#fffdf6" stroke="#33291c" strokeWidth="3" strokeLinejoin="round"
      />
      <path d="M54 56q6-5 12 0" fill="none" stroke="#33291c" strokeWidth="3" />
      <circle cx="45" cy="61" r="4" fill="#33291c" />
      <circle cx="75" cy="61" r="4" fill="#33291c" />
    </svg>
  )
}
