// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Schätzen',
      text: 'Alle sehen dieselbe Frage und tippen geheim eine Zahl. Wissen müsst ihr sie nicht.',
    },
    {
      title: 'Wetten',
      text: 'Die Tipps werden der Grösse nach aufgereiht. Setze zwei Chips auf die Tipps, die du für die besten hältst.',
    },
    {
      title: 'Auflösen',
      text: 'Es gewinnt der Tipp, der am nächsten ist, ohne zu hoch zu sein. Wer darauf gesetzt hat, bekommt Punkte.',
    },
  ],
  sections: [
    {
      title: 'Tipps und Quoten',
      items: [
        'Ein genau richtiger Tipp ist nicht zu hoch. Gleiche Tipps teilen sich ein Feld.',
        'Der Tipp in der Mitte zahlt 2 zu 1, nach aussen 3, 4 und höchstens 5 zu 1.',
        'Bei einer geraden Anzahl Tipps bleibt die Mitte leer, und die beiden mittleren zahlen 2 zu 1.',
        '«Alle Tipps zu hoch» zahlt 6 zu 1.',
        'Wer den besten Tipp geschrieben hat, bekommt doppelt so viele Punkte, wie der Tipp zahlt: bei 3 zu 1 sind es 6. Bei gleichen Tipps bekommen sie alle.',
      ],
    },
    {
      title: 'Chips und Punkte',
      items: [
        'Beide Chips müssen liegen, auf einem Feld oder auf zwei. Auch dein eigener Tipp ist erlaubt.',
        'Jeder Chip zählt 1 und bleibt dir immer.',
        'Dazu kannst du beliebig viele deiner Punkte auf einen Chip legen. Liegt er falsch, sind sie weg.',
        'Liegt er richtig, behältst du sie und gewinnst den ganzen Einsatz mal die Quote: Ein Chip mit 4 Punkten bei 3 zu 1 bringt 15.',
        'Niemand sieht deine Chips, bis die Runde aufgelöst ist. Bis du auf «Fertig» tippst, kannst du sie verschieben.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Wer nach der letzten Frage am meisten Punkte hat, gewinnt. Bei Gleichstand gewinnen alle Besten.',
        'Die 60 Sekunden sind nur eine Erinnerung. Niemandem wird etwas abgeschnitten.',
        'Der Host kann ohne Personen weitermachen, die offline sind. Unfertige Wetten zählen dann nicht.',
        'Der Host kann eine Frage ersetzen oder nach der Auflösung annullieren. Dann kommt eine neue.',
        'Neue Leute können nach einer Auflösung dazukommen und starten mit 0 Punkten.',
      ],
    },
  ],
}
