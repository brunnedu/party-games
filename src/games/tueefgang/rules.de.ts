// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Frage aussuchen',
      text: 'Eins von euch bekommt zwei Fragen und sucht eine für das andere aus. Dann wird gewechselt.',
    },
    {
      title: 'Beide antworten',
      text: 'Wer gefragt wurde, antwortet zuerst, dann auch das andere. Lasst euch Zeit und fragt nach.',
    },
    {
      title: 'Immer tiefer',
      text: 'Je 5 Fragen zum Schnorcheln, Tauchen und in der Tiefsee. Dazwischen taucht ihr kurz auf.',
    },
  ],
  sections: [
    {
      title: 'Gut zu wissen',
      items: [
        '«Andere Frage» kann jedes von euch jederzeit tippen, ohne Begründung.',
        'Ein «Weiter» reicht für beide.',
        'Es gibt keine Punkte, und eure Antworten werden nirgends gespeichert.',
        'Die Minute am Schluss ist freiwillig.',
        'Wer den Raum verlässt, beendet das Spiel. Neu laden ist kein Problem.',
      ],
    },
  ],
}
