import type { CSSProperties, ReactNode } from 'react'

const INK = '#33291c'
const PAPER = '#fffdf6'
const RED = '#b0432b'
const WOOD = '#c98a4b'
const WOOD_DARK = '#9c6432'
const WOOD_LIGHT = '#dca566'
const INSIDE = '#4d3320'
const GOLD = '#f0c04a'
const GREEN = '#9ec9b4'
const BLUE = '#3a5f8a'
const LILAC = '#c9b3dd'

const HAND = { fontFamily: 'var(--font-hand)', fontWeight: 600 } as const

const outline = (width = 3.5) => ({
  stroke: INK,
  strokeWidth: width,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
})

/** A piece that pops out of the chest when the picture appears. */
function Pop({ step, children }: { step: number; children: ReactNode }) {
  return (
    <g className="chest-pop" style={{ animationDelay: `${step * 70}ms` } as CSSProperties}>
      {children}
    </g>
  )
}

type At = { x: number; y: number }

function BigDie({ x, y, size, turn, fill = RED, pips = PAPER, line = 3.5 }: At & {
  size: number
  turn: number
  fill?: string
  pips?: string
  line?: number
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size / 30})`}>
      <rect x="-15" y="-15" width="30" height="30" rx="7" fill={fill} {...outline((line * 30) / size)} />
      {[-7, 0, 7].map((p) => (
        <circle key={p} cx={p} cy={p} r="3.4" fill={pips} />
      ))}
    </g>
  )
}

function Card({ x, y, turn, mark, color }: At & { turn: number; mark: string; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect x="-19" y="-28" width="38" height="56" rx="5" fill={PAPER} {...outline()} />
      <text y="12" textAnchor="middle" fontSize="40" fill={color} style={HAND}>
        {mark}
      </text>
    </g>
  )
}

function Meeple({ x, y, size, turn, fill }: At & { size: number; turn: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path
        d="M0-24c6 0 10 4 10 9 0 3-1 5-3 6 9 2 17 6 17 11 0 3-4 4-10 3 3 6 8 12 8 17 0 2-1 3-3 3H5L0 15l-5 10h-14c-2 0-3-1-3-3 0-5 5-11 8-17-6 1-10 0-10-3 0-5 8-9 17-11-2-1-3-3-3-6 0-5 4-9 10-9z"
        fill={fill}
        {...outline(3.5 / size)}
      />
    </g>
  )
}

function Sparkle({ x, y, size, fill = GOLD }: At & { size: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size})`}
      d="M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10z"
      fill={fill}
      {...outline(2 / size)}
    />
  )
}

function Nail({ x, y }: At) {
  return <circle cx={x} cy={y} r="2.4" fill={GOLD} stroke={INK} strokeWidth="1.2" />
}

/** The big logo: an open chest full of game pieces, with the name painted on the wood. */
export function ChestLogo({ className, label }: { className?: string; label: string }) {
  return (
    <svg className={className} viewBox="0 0 260 226" role="img" aria-label={label}>
      <ellipse cx="130" cy="214" rx="104" ry="8" fill={INK} opacity=".13" />

      {/* Open lid */}
      <path d="M46 126V74Q46 32 90 32H170Q214 32 214 74V126Z" fill={WOOD_LIGHT} {...outline(4)} />
      <path d="M59 126V77Q59 45 93 45H167Q201 45 201 77V126Z" fill={INSIDE} {...outline(3)} />
      <path d="M130 33V44M84 35l4 11M176 35l-4 11" fill="none" stroke={WOOD_DARK} strokeWidth="2.5" strokeLinecap="round" />
      <Nail x={53} y={82} />
      <Nail x={207} y={82} />
      <Nail x={66} y={47} />
      <Nail x={194} y={47} />

      {/* Pieces in the chest */}
      <Pop step={1}>
        <g transform="translate(130 104)">
          <path d="M-48 0A48 48 0 0 1 48 0Z" fill={PAPER} {...outline()} />
          <path d="M0 0L-7-47.5A48 48 0 0 1 9-47.1Z" fill={GOLD} />
          <path d="M0 0L9-47.1A48 48 0 0 1 23-42.1Z" fill={RED} />
          <path d="M0 0L23-42.1A48 48 0 0 1 35-32.8Z" fill={BLUE} />
          <path d="M-48 0A48 48 0 0 1 48 0Z" fill="none" {...outline()} />
        </g>
      </Pop>
      <Pop step={2}>
        <Card x={75} y={106} turn={-22} mark="?" color={RED} />
      </Pop>
      <Pop step={3}>
        <Card x={188} y={108} turn={20} mark="1" color={BLUE} />
      </Pop>
      <Pop step={4}>
        <Meeple x={98} y={107} size={1.1} turn={-15} fill={GREEN} />
      </Pop>
      <Pop step={5}>
        <Meeple x={167} y={111} size={0.95} turn={16} fill={LILAC} />
      </Pop>
      <Pop step={6}>
        <BigDie x={133} y={97} size={44} turn={11} />
      </Pop>

      {/* Pieces in the air */}
      <Pop step={7}>
        <g transform="translate(40 42) rotate(-10)">
          <path
            d="M-26-18H26Q32-18 32-12V10Q32 16 26 16H8L10 29L-6 16H-26Q-32 16-32 10V-12Q-32-18-26-18Z"
            fill={PAPER}
            {...outline()}
          />
          <text y="9" textAnchor="middle" fontSize="30" fill={INK} style={HAND}>
            Hä?
          </text>
        </g>
      </Pop>
      <Pop step={8}>
        <BigDie x={232} y={82} size={24} turn={24} fill={PAPER} pips={INK} />
        <path d="M222 101l-6 8M233 102l-3 10" fill="none" {...outline(2.5)} />
      </Pop>
      <Pop step={9}>
        <Sparkle x={221} y={36} size={1.2} />
        <Sparkle x={20} y={98} size={0.75} fill={PAPER} />
        <Sparkle x={178} y={17} size={0.75} />
        {(
          [
            [84, 13, RED, 30],
            [243, 126, GREEN, -25],
            [26, 128, BLUE, 55],
            [136, 10, LILAC, -40],
          ] as const
        ).map(([x, y, fill, turn]) => (
          <rect
            key={fill}
            x={x}
            y={y}
            width="6"
            height="12"
            rx="2"
            fill={fill}
            stroke={INK}
            strokeWidth="1.2"
            transform={`rotate(${turn} ${x} ${y})`}
          />
        ))}
      </Pop>

      {/* Chest. The wood behind the name stays plain, so that the letters are easy to read. */}
      {[58, 184].map((x) => (
        <rect key={x} x={x} y="200" width="18" height="12" rx="4" fill={INSIDE} {...outline(3)} />
      ))}
      <path d="M42 130H218L212 198Q211 206 203 206H57Q49 206 48 198Z" fill={WOOD} {...outline(4)} />
      <path d="M58 145h26M168 144h24M62 197h38M152 198h36" fill="none" stroke={WOOD_DARK} strokeWidth="2.2" strokeLinecap="round" />
      {/* Metal corners */}
      <path d="M43 136H53V152H44.4ZM217 136H207V152H215.6Z" fill={RED} {...outline(2.5)} />
      <path d="M47 187L48 198Q49 206 57 206H66V196H57V187ZM213 187L212 198Q211 206 203 206H194V196H203V187Z" fill={RED} {...outline(2.5)} />
      <rect x="36" y="120" width="188" height="17" rx="6" fill={WOOD_LIGHT} {...outline()} />
      <path d="M48 126h40M164 130h44" fill="none" stroke={WOOD_DARK} strokeWidth="2" strokeLinecap="round" />
      <rect x="119" y="125" width="22" height="19" rx="4" fill={GOLD} {...outline(3)} />
      <circle cx="130" cy="133" r="3" fill={INK} />
      <path d="M130 134v5" fill="none" {...outline(2.5)} />

      {/* The name, each letter slightly tilted as if painted by hand. The fixed length keeps it on
          the chest even while the font is still loading. */}
      <text
        transform="rotate(-3 130 174)"
        x="130"
        y="186"
        textAnchor="middle"
        textLength="146"
        lengthAdjust="spacingAndGlyphs"
        fontSize="42"
        rotate="-5 3 -2 4 -3 -4 3 -2 4 -3 3"
        fill={PAPER}
        stroke={INK}
        strokeWidth="6.5"
        strokeLinejoin="round"
        paintOrder="stroke"
        style={HAND}
      >
        Spielchiste
      </text>
    </svg>
  )
}

/**
 * The small mark: the lid just open, a die peeking out. Few shapes, so it works at tab size.
 * public/favicon.svg is the same drawing.
 */
export function ChestIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 -2 64 64" aria-hidden="true">
      <g transform="rotate(-10 8 29)">
        <path d="M8 28V20Q8 7 22 7H42Q56 7 56 20V28Z" fill={WOOD} {...outline()} />
        <rect x="5" y="24" width="54" height="9" rx="4" fill={WOOD_LIGHT} {...outline(3)} />
      </g>
      <path d="M10 42V31L54 24V42Z" fill={INSIDE} />
      <BigDie x={37} y={32.5} size={23} turn={14} fill={PAPER} pips={RED} line={3} />
      <rect x="7" y="41" width="50" height="19" rx="4" fill={WOOD} {...outline()} />
      <path d="M14 43h7v15h-7zM43 43h7v15h-7z" fill={RED} />
      <rect x="4" y="37" width="56" height="9" rx="4" fill={WOOD_LIGHT} {...outline(3)} />
    </svg>
  )
}
