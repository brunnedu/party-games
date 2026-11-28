// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Wort ansehen',
      text: 'Eine Person rät. Alle anderen sehen das Geheimwort. Kennt es jemand nicht, überspringt ihr es.',
    },
    {
      title: 'Hinweise schreiben',
      text: 'Jede andere Person schreibt geheim ein Wort als Hinweis. Gleiche Hinweise werden gestrichen.',
    },
    {
      title: 'Raten',
      text: 'Die ratende Person sieht die übrigen Hinweise. Sie rät einmal oder passt.',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Ihr spielt zusammen mit 13 Karten. Richtig geraten gibt einen Punkt.',
        'Passen kostet die Karte.',
        'Falsch geraten kostet diese und die nächste Karte. Bei der letzten Karte verliert ihr stattdessen einen Punkt.',
      ],
    },
    {
      title: 'Hinweise prüfen',
      items: [
        'Bevor geraten wird, könnt ihr weitere Hinweise streichen, die ungültig oder zu ähnlich sind, zum Beispiel «Hund» und «Hunde» oder eine Form des Geheimworts.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Das Wort vor den Hinweisen zu überspringen, kostet keine Karte.',
        'Während eines Spiels kann niemand neu dazukommen.',
      ],
    },
  ],
}
