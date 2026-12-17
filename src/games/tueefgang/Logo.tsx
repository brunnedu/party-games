import type { LogoProps } from '../../core/game'

const INK = '#33291c'

/** Three layers of water, ever darker, with an anchor going down. */
export function TueefgangLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 120 74" aria-hidden="true">
      <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
        <path d="M8 20q13-9 26 0t26 0t26 0t26 0v44q0 6-6 6H14q-6 0-6-6z" fill="#8cc6d3" />
        <path d="M8 37q13-9 26 0t26 0t26 0t26 0v27q0 6-6 6H14q-6 0-6-6z" fill="#4e97ad" />
        <path d="M8 54q13-9 26 0t26 0t26 0t26 0v10q0 6-6 6H14q-6 0-6-6z" fill="#2f6278" />
      </g>
      {/* The anchor, drawn twice: an ink outline under the colour. */}
      <g
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(60 44) scale(0.8) translate(-60 -44)"
      >
        {[
          { stroke: INK, strokeWidth: 7 },
          { stroke: '#f2b84b', strokeWidth: 4 },
        ].map((line) => (
          <g key={line.stroke} {...line}>
            <circle cx="60" cy="25" r="4.5" />
            <path d="M60 30v33M50 37h20M43 50q2 13 17 13t17-13M39 55l4-6l6 4M81 55l-4-6l-6 4" />
          </g>
        ))}
      </g>
      <g fill="#fffaf0" stroke={INK} strokeWidth="1.2">
        <circle cx="74" cy="21" r="3.5" />
        <circle cx="81" cy="13" r="2.6" />
        <circle cx="76" cy="6" r="1.8" />
      </g>
    </svg>
  )
}
