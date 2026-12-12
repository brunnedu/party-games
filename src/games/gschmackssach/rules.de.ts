// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Sortieren und mitraten',
      text: 'Jede Runde gibt es ein Thema mit 3 oder 5 Dingen, wie der Host wählt. Eins sortiert nach dem eigenen Geschmack, das andere rät gleichzeitig diese Reihenfolge. Dann wird getauscht.',
    },
    {
      title: 'Aufdecken und reden',
      text: 'Seid ihr beide fertig, seht ihr die Reihenfolge und den Tipp nebeneinander. Fragt ruhig nach: Warum ist das zuoberst?',
    },
    {
      title: 'Gemeinsam Punkte',
      text: 'Genau der richtige Platz gibt 2 Punkte, einen daneben 1 Punkt. Niemand gewinnt oder verliert.',
    },
  ],
  sections: [
    {
      title: 'Sortieren',
      items: [
        'Tippe die Dinge der Reihe nach an: Was zuerst kommt, ist für dich zuoberst.',
        'Nochmal tippen entfernt die Zahl wieder.',
        'Mit «Fertig» liegt deine Reihenfolge fest. Das andere sieht sie erst, wenn beide fertig sind.',
        'Passt das Thema nicht, kann eins von euch ein anderes holen, solange noch niemand fertig ist.',
      ],
    },
    {
      title: 'Ablauf',
      items: [
        'Es sind 10 Runden. Jedes ist 5 Mal an der Reihe mit dem eigenen Geschmack.',
        'Wer beginnt, wird ausgelost.',
        'Zur nächsten Runde geht es, wenn beide auf «Weiter» getippt haben.',
        'Wer den Raum verlässt, beendet das Spiel. Neu laden ist kein Problem, nur noch nicht abgeschickte Zahlen sind dann weg.',
      ],
    },
  ],
}
