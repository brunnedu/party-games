// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Wahrheit festlegen',
      text: 'Eine Person ist die Sphinx. Sie wählt einen Satz und ergänzt ihn ehrlich.',
    },
    {
      title: 'Fälschen',
      text: 'Die anderen erfinden Antworten, die man der Sphinx zutraut.',
    },
    {
      title: 'Abstimmen',
      text: 'Die Sphinx liest alle Antworten mit Nummern vor. Welche ist ihre echte?',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Du findest die Wahrheit: 1 Punkt.',
        'Jemand tippt auf deine Fälschung: 1 Punkt pro Stimme.',
        'Die Sphinx bekommt 1 Punkt für jede richtige Stimme.',
        'Haben mehrere dieselbe Antwort geschrieben, bekommen sie dafür nichts. Das gilt auch für die Wahrheit.',
        'Ab 4 Personen: Finden alle die Wahrheit, bekommt die Sphinx nichts (bei mindestens zwei Stimmen).',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Die Sphinx kann ihre Antwort nicht mehr ändern, sobald sie festgelegt ist. Vor dem Vorlesen darf sie alle Antworten üben und mischen.',
        'Für die eigene Antwort kannst du nicht stimmen, ausser jemand hat dieselbe geschrieben.',
        'Alle sind gleich oft die Sphinx: bei 3 bis 5 Personen je zweimal, bei 6 bis 10 je einmal.',
        'Neue Leute können zwischen den Runden dazukommen.',
      ],
    },
  ],
}
