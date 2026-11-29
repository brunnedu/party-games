// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Rolle ansehen',
      text: 'Alle sehen die Kategorie. Alle ausser dem Imposter kennen auch das Geheimwort.',
    },
    {
      title: 'Zeichnen',
      text: 'Reihum zeichnet jede Person eine Linie am gemeinsamen Bild, zweimal. Der Imposter blufft mit.',
    },
    {
      title: 'Abstimmen',
      text: 'Wer ist der Imposter? Wird er erwischt, darf er noch laut das Geheimwort raten.',
    },
  ],
  sections: [
    {
      title: 'Zeichnen',
      items: [
        'Eine Linie reicht vom Aufsetzen bis zum Loslassen. Ein Punkt zählt auch.',
        'Mit «Nochmal» kannst du neu anfangen. Die anderen sehen die Linie erst nach «Passt».',
        'Halte einen Namen, um nur diese Linien zu sehen.',
      ],
    },
    {
      title: 'Abstimmung',
      items: [
        'Sie beginnt nach der letzten Linie. Du kannst nicht für dich selbst stimmen.',
        'Wer die meisten Stimmen hat, ist verdächtigt. Bei Gleichstand gibt es eine Stichwahl. Steht es wieder gleich, entkommt der Imposter.',
      ],
    },
    {
      title: 'Raten',
      items: [
        'Der erwischte Imposter sagt seinen Tipp laut. Danach deckt der Host das Wort auf und entscheidet, ob er zählt.',
        'Ist der Host selbst der Imposter, entscheidet die nächste Person in der Reihenfolge.',
      ],
    },
    {
      title: 'Punkte',
      items: [
        'Der Imposter entkommt: Er bekommt 2 Punkte.',
        'Erwischt, aber das Wort erraten: Der Imposter bekommt 1 Punkt.',
        'Erwischt und falsch geraten: Alle anderen bekommen 1 Punkt.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Es gibt immer genau einen Imposter. Am besten spielt ihr zu viert oder mehr.',
        'Der Host beendet das Spiel. Neue Leute können zwischen den Runden dazukommen.',
      ],
    },
  ],
}
