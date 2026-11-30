// Our own drawings. Good and bad differ in face, shape and colour; a ghost of
// unknown kind has no face.
import type { Kind } from './api'

const BODY = 'M8 54V28C8 13 18 5 30 5s22 8 22 23v26l-7.3-5-7.4 5-7.3-5-7.3 5-7.4-5z'

/** The drawing itself, in a 60x60 box. */
export function GhostShape({ kind }: { kind: Kind | null }) {
  if (kind === 'good') {
    return (
      <>
        <path d={BODY} fill="#fffdf6" stroke="#2f6b66" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="22" cy="25" r="3.8" fill="#23332f" />
        <circle cx="38" cy="25" r="3.8" fill="#23332f" />
        <path
          d="M20 34q10 10 20 0"
          fill="none"
          stroke="#23332f"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="15.5" cy="33" r="3.4" fill="#f2a7a0" />
        <circle cx="44.5" cy="33" r="3.4" fill="#f2a7a0" />
      </>
    )
  }
  if (kind === 'bad') {
    return (
      <>
        <path d="M13 17 9 3l13 7zM47 17 51 3 38 10z" fill="#6b2340" />
        <path d={BODY} fill="#6b2340" stroke="#3a0f21" strokeWidth="3" strokeLinejoin="round" />
        <path d="M16 20l11 6M44 20l-11 6" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="22.5" cy="28" r="3.2" fill="#ffd84d" />
        <circle cx="37.5" cy="28" r="3.2" fill="#ffd84d" />
        <path
          d="M19 40l5.5-4 5.5 4 5.5-4 5.5 4"
          fill="none"
          stroke="#fff"
          strokeWidth="2.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </>
    )
  }
  return (
    <>
      <path d={BODY} fill="#8d8a99" stroke="#4d4a59" strokeWidth="3" strokeLinejoin="round" />
      <text x="30" y="40" textAnchor="middle" fontWeight="800" fontSize="27" fill="#fff">
        ?
      </text>
    </>
  )
}

export function Ghost({ kind }: { kind: Kind | null }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <GhostShape kind={kind} />
    </svg>
  )
}
