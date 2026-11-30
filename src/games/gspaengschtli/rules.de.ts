// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Heimlich aufstellen',
      text: 'Du hast 4 gute und 4 böse Gspängschtli. Wähle, wo die guten stehen. Nur du siehst, welche welche sind.',
    },
    {
      title: 'Ziehen und fangen',
      text: 'Abwechselnd zieht ihr ein eigenes Gspängschtli ein Feld weit, nicht schräg. Ziehst du auf ein fremdes, fängst du es, und ihr seht beide, ob es gut oder böse war.',
    },
    {
      title: 'Gewinnen',
      text: 'Du gewinnst, wenn du alle 4 guten fängst, wenn dein Gegenüber alle deine 4 bösen fängt oder wenn du ein gutes durch einen Ausgang hinausbringst.',
    },
  ],
  sections: [
    {
      title: 'Ausgänge',
      items: [
        'Deine beiden Ausgänge sind in den Ecken auf der Seite deines Gegenübers.',
        'Steht zu Beginn deines Zuges ein gutes Gspängschtli in einer solchen Ecke, leuchtet der Pfeil darüber. Hinausgehen ist dein Zug, und du gewinnst.',
        'Dein Gegenüber kann es also vorher noch fangen.',
        'Böse Gspängschtli können nicht hinaus.',
      ],
    },
    {
      title: 'Ziehen',
      items: [
        'Wer beginnt, wird ausgelost.',
        'Ein Tipp auf ein markiertes Feld zieht sofort. Zurücknehmen geht nicht.',
        'Der letzte Zug bleibt blau markiert.',
        'Aussetzen gibt es nicht.',
      ],
    },
    {
      title: 'Ende',
      items: [
        'Kommt ihr nicht weiter, könnt ihr jederzeit ein Unentschieden anbieten. Es gilt nur, wenn beide einverstanden sind.',
        'Am Schluss werden alle Gspängschtli aufgedeckt.',
        'Wer den Raum verlässt, beendet das Spiel. Neu laden ist kein Problem.',
      ],
    },
  ],
}
