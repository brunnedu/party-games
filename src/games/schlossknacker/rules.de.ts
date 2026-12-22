// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Code machen',
      text: 'Ein Code hat vier Farben. Wer ihn macht, wählt der Host in der Lobby.',
    },
    {
      title: 'Knacken',
      text: 'Alle raten gleichzeitig, jede Person in ihrem Tempo. Nach jedem Versuch gibt es Hinweise.',
    },
    {
      title: 'Vergleichen',
      text: 'Wer mit den wenigsten Versuchen knackt, gewinnt die Runde.',
    },
  ],
  sections: [
    {
      title: 'Hinweise',
      items: [
        'Schwarzer Punkt: eine Farbe ist am richtigen Platz.',
        'Weisser Punkt: eine Farbe kommt vor, steht aber am falschen Platz.',
        'Die Reihenfolge der Punkte sagt nichts darüber, welche Stelle gemeint ist.',
        'Farben dürfen mehrmals vorkommen.',
      ],
    },
    {
      title: 'Punkte',
      items: [
        'Du hast 10 Versuche.',
        'Wer knackt, bekommt 1 Punkt für jede Person dahinter.',
        'Bei gleich vielen Versuchen zählt, wer schneller war.',
        'Für das Machen eines Codes gibt es keine Punkte.',
      ],
    },
    {
      title: 'Zuschauen',
      items: [
        'Von den anderen siehst du die Anzahl Versuche und den besten Hinweis.',
        'Ihre Farben siehst du, wenn du selbst fertig bist oder ihren Code gemacht hast.',
      ],
    },
  ],
}
