import { Ghost } from './Ghost'
import { s } from './strings.de'

/** The ghosts one player has captured: 4 places for good ones, 4 for bad ones. */
export function Tally({
  label,
  good,
  bad,
  className,
}: {
  label: string
  good: number
  bad: number
  className: string
}) {
  return (
    <div className={`gsp-tally ${className}`}>
      <span>{label}</span>
      <span className="gsp-slots" role="img" aria-label={s.tally(good, bad)}>
        {(['good', 'bad'] as const).map((kind) => (
          <span key={kind} className="gsp-slot-group">
            {[0, 1, 2, 3].map((i) => {
              const full = i < (kind === 'good' ? good : bad)
              return (
                <span key={i} className={`gsp-slot${full ? ' full' : ''}`}>
                  {full && <Ghost kind={kind} />}
                </span>
              )
            })}
          </span>
        ))}
      </span>
    </div>
  )
}
