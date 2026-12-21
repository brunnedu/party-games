import type { LogoProps } from '../../core/game'

const INK = '#33291c'

/** A board of tiles with point values, one tile lit up. */
export function QuizbrettLogo({ className }: LogoProps) {
  const cols = [16, 44, 72]
  const rows = [14, 31, 48]
  const values = ['100', '200', '300']
  return (
    <svg className={className} viewBox="0 0 120 74" aria-hidden="true">
      <rect x="6" y="5" width="108" height="64" rx="8" fill="#2d4a8a" stroke={INK} strokeWidth="1.5" />
      {cols.map((x, c) =>
        rows.map((y, r) => {
          const lit = c === 1 && r === 1
          return (
            <g key={`${c}-${r}`}>
              <rect
                x={x + 2}
                y={y}
                width="26"
                height="14"
                rx="3"
                fill={lit ? '#f2c94c' : '#3f63ad'}
                stroke={INK}
                strokeWidth="1"
              />
              <text
                x={x + 15}
                y={y + 10.5}
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fontFamily="Nunito, system-ui, sans-serif"
                fill={lit ? INK : '#f2c94c'}
              >
                {values[r]}
              </text>
            </g>
          )
        }),
      )}
      <path d="M104 12v50" stroke="#f2c94c" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
    </svg>
  )
}
