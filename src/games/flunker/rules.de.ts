// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Erfinden',
      text: 'Alle sehen einen Satz mit einer Lücke und schreiben geheim eine falsche Antwort dazu, die möglichst echt klingt.',
    },
    {
      title: 'Raten',
      text: 'Alle Antworten werden gemischt, mit der richtigen dazwischen. Tippe auf die, die du für wahr hältst.',
    },
    {
      title: 'Auflösen',
      text: 'Der Host deckt die Antworten nacheinander auf: wer sie geschrieben hat und wer darauf hereingefallen ist.',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Wer die richtige Antwort tippt, bekommt 1000 Punkte.',
        'Für jede Stimme, die deine falsche Antwort bekommt, kriegst du 500 Punkte.',
        'Schreiben zwei Leute dieselbe Antwort, wird sie zu einer Karte, und beide bekommen die Punkte.',
        'Für deine eigene Antwort kannst du nicht stimmen.',
        'In den letzten zwei Runden zählt alles doppelt.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Ist deine Antwort zu nah an der richtigen, sagt dir die App das. Verraten wird die richtige nicht.',
        'Gibt es zu wenige falsche Antworten, mischt das Spiel selbst erfundene dazu. Stimmen dafür bringen niemandem Punkte.',
        'Du kannst deine Antwort und deine Stimme ändern, bis alle fertig sind.',
        'Die Zeit ist nur eine Erinnerung. Der Host kann jederzeit weitergehen: wer nichts geschrieben hat, stimmt trotzdem mit.',
        'Am Ende gibt es eine Rangliste und drei Auszeichnungen: Bester Schwindler, Spürnase und Leichtgläubigster.',
        'Neue Leute können nach einer Auflösung dazukommen und starten mit 0 Punkten.',
      ],
    },
  ],
}
