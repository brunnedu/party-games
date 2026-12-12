import { Scoop } from './Scoop'
import { s } from './strings.de'
import type { Slots } from './table'
import type { Topic } from './topics'

/** The things to rank in the topic's order, tapped one after the other. */
export function Sorter({
  topic,
  things,
  slots,
  onTap,
}: {
  topic: Topic
  things: readonly number[]
  slots: Slots
  /** Left out once it is sent. */
  onTap?: (thing: number) => void
}) {
  return (
    <ul className="gs-things">
      {things.map((thing) => {
        const label = topic.things[thing]!
        const at = slots.indexOf(thing)
        const place = at < 0 ? null : at + 1
        return (
          <li key={thing}>
            <button
              type="button"
              className={place === null ? 'gs-thing' : 'gs-thing numbered'}
              aria-label={`${label}, ${place === null ? s.noPlace : s.place(place)}`}
              aria-disabled={!onTap}
              onClick={() => onTap?.(thing)}
            >
              <Scoop place={place} />
              <span>{label}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
