// The artwork: scoops of ice cream, one flavour per place.

/** Places 1 to 5. All light enough for the dark numbers. */
export const FLAVOURS = ['#f0a3a0', '#f6c667', '#b9d48b', '#a9cfe0', '#d3b8e3'] as const

const INK = '#33291c'

/** A scoop with its drips, in a 30 by 30 box. */
export function ScoopShape({ place }: { place: number }) {
  return (
    <>
      <path
        d="M4 21C1 20 1 14 5 13C5 6 9 2 15 2s10 4 10 11c4 1 4 7 1 8c-1 3-4 3-6 1c-2 3-7 3-9 0c-2 3-6 3-6 1c-2 1-5 0-5-2z"
        fill={FLAVOURS[place - 1]}
        stroke={INK}
        strokeWidth="1.5"
        strokeLinejoin="round"
        transform="translate(0 1.5)"
      />
      <text
        x="15"
        y="20"
        textAnchor="middle"
        fontFamily="var(--font-hand)"
        fontSize="19"
        fontWeight="700"
        fill={INK}
      >
        {place}
      </text>
    </>
  )
}

/** The number of a place. Empty while no thing has been tapped into it. */
export function Scoop({ place }: { place: number | null }) {
  return (
    <svg className="gs-scoop" viewBox="0 0 30 30" aria-hidden="true">
      {place === null ? (
        <circle
          cx="15"
          cy="15"
          r="11"
          fill="none"
          stroke="#8a7655"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
      ) : (
        <ScoopShape place={place} />
      )}
    </svg>
  )
}
