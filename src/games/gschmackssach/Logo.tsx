import type { LogoProps } from '../../core/game'
import { ScoopShape } from './Scoop'

const INK = '#33291c'

function Cone({ x, y, place }: { x: number; y: number; place: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M7 24L18 52L29 24z" fill="#dba65f" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 31L22 42M26 31L14 42M12 27L18 33L24 27" fill="none" stroke="#9a6b2f" strokeWidth="1.2" />
      <g transform="scale(1.2)">
        <ScoopShape place={place} />
      </g>
    </g>
  )
}

/** Three ice creams on a ranking: first, second and third place. */
export function GschmackssachLogo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 120 74" aria-hidden="true">
      <g transform="rotate(-12 25 50)">
        <Cone x={7} y={18} place={2} />
      </g>
      <g transform="rotate(12 95 50)">
        <Cone x={77} y={18} place={3} />
      </g>
      <Cone x={42} y={5} place={1} />
      <path
        d="M96 13c-6-4-8-7-7-9c1-3 5-3 7 0c2-3 6-3 7 0c1 2-1 5-7 9z"
        fill="#b0432b"
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}
