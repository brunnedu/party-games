// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Rolle ansehen',
      text: 'Alle sehen 16 Wörter einer Kategorie. Alle ausser dem Imposter kennen das Geheimwort.',
    },
    {
      title: 'Hinweise sagen',
      text: 'Sagt reihum je ein Wort zum Geheimwort, ohne zu viel zu verraten. Der Imposter blufft mit.',
    },
    {
      title: 'Abstimmen',
      text: 'Wer ist der Imposter? Wird er erwischt, darf er noch das Geheimwort raten.',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Der Imposter entkommt: Er bekommt 2 Punkte.',
        'Erwischt, aber das Wort erraten: Der Imposter bekommt 1 Punkt.',
        'Erwischt und falsch geraten: Alle anderen bekommen 1 Punkt.',
      ],
    },
    {
      title: 'Abstimmung',
      items: [
        'Der Host startet die Abstimmung. Du kannst nicht für dich selbst stimmen.',
        'Bei Gleichstand gibt es eine Stichwahl. Steht es wieder gleich, entkommt der Imposter.',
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
