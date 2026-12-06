// A game's short rules.
import type { Rules } from '../game'
import { t } from '../strings.de'
import { Sheet } from './Sheet'

export function RulesSheet({
  rules,
  color,
  onClose,
}: {
  rules: Rules
  /** The game's color, used for the step numbers. */
  color: string
  onClose: () => void
}) {
  return (
    <Sheet title={t.rulesTitle} doneLabel={t.rulesDone} color={color} onClose={onClose}>
      <ol className="rules-steps">
        {rules.steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            {step.text}
          </li>
        ))}
      </ol>
      {rules.sections.map((section) => (
        <details key={section.title}>
          <summary>{section.title}</summary>
          <ul>
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      ))}
    </Sheet>
  )
}
