import { CODE_LENGTH, COLOR_COUNT, type Guess, type Hint } from './api'
import { s } from './strings.de'

// Each colour has its own shape, for those who can't tell the colours apart:
// circle, triangle, square, star, diamond, cross.
const SHAPES = [
  'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z',
  'M12 3l10 17H2z',
  'M4.5 4.5h15v15h-15z',
  'M12 2l3 6.8 7.3.7-5.5 4.9 1.6 7.2-6.4-3.8-6.4 3.8 1.6-7.2-5.5-4.9 7.3-.7z',
  'M12 2l8.5 10-8.5 10-8.5-10z',
  'M8.5 2.5h7v6h6v7h-6v6h-7v-6h-6v-7h6z',
]

export function Peg({ color }: { color: number }) {
  return (
    <svg className={`lock-peg lock-color-${color}`} viewBox="0 0 24 24" role="img" aria-label={s.colors[color]}>
      <path d={SHAPES[color]} />
    </svg>
  )
}

export function Code({ code }: { code: number[] }) {
  return (
    <span className="lock-code">
      {code.map((color, i) => (
        <Peg key={i} color={color} />
      ))}
    </span>
  )
}

/** One dot per right colour: filled in the right place, a ring elsewhere. */
export function Hints({ exact, near }: Hint) {
  return (
    <span className="lock-hints" role="img" aria-label={s.hint(exact, near)}>
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <span key={i} className={i < exact ? 'exact' : i < exact + near ? 'near' : undefined} />
      ))}
    </span>
  )
}

export function Legend() {
  return (
    <p className="lock-legend muted">
      <span className="lock-hints">
        <span className="exact" />
      </span>
      {s.legendExact}
      <span className="lock-hints">
        <span className="near" />
      </span>
      {s.legendNear}
    </p>
  )
}

export function Guesses({ guesses }: { guesses: Guess[] }) {
  return (
    <ol className="lock-guesses">
      {guesses.map((g, i) => (
        <li key={i}>
          <span className="muted">{i + 1}.</span>
          <Code code={g.code} />
          <Hints exact={g.exact} near={g.near} />
        </li>
      ))}
    </ol>
  )
}

/** Four places, filled from the palette; a tap on a place empties it. */
export function CodeInput({
  value,
  onChange,
}: {
  value: (number | null)[]
  onChange: (value: (number | null)[]) => void
}) {
  const free = value.indexOf(null)
  const put = (at: number, color: number | null) =>
    onChange(value.map((c, i) => (i === at ? color : c)))
  return (
    <div className="lock-input">
      <div className="lock-slots">
        {value.map((color, i) => (
          <button
            key={i}
            type="button"
            className="lock-slot"
            disabled={color === null}
            aria-label={color === null ? s.emptySlot(i + 1) : s.filledSlot(i + 1, s.colors[color]!)}
            onClick={() => put(i, null)}
          >
            {color !== null && <Peg color={color} />}
          </button>
        ))}
      </div>
      <div className="lock-palette">
        {Array.from({ length: COLOR_COUNT }, (_, color) => (
          <button key={color} type="button" disabled={free < 0} onClick={() => put(free, color)}>
            <Peg color={color} />
          </button>
        ))}
      </div>
    </div>
  )
}
