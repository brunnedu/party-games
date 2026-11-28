// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Hinweis geben',
      text: 'Eine Person sieht als Einzige das Ziel auf der Skala zwischen zwei Gegensätzen. Sie gibt dazu einen Hinweis, laut oder eingetippt.',
    },
    {
      title: 'Zeiger stellen',
      text: 'Die anderen stellen den Zeiger dorthin, wo sie das Ziel vermuten.',
    },
    {
      title: 'Aufdecken',
      text: 'Je näher am Ziel, desto mehr Punkte.',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Abstand zum Ziel auf einer Skala von 0 bis 100: bis 4 gibt 4 Punkte, bis 11 gibt 3, bis 18 gibt 2.',
      ],
    },
    {
      title: 'Kooperativ oder Wettkampf',
      items: [
        'Der Host wählt die Spielart vor dem Start.',
        'Kooperativ: Ihr sammelt gemeinsam Punkte. Wer den Hinweis gibt, wählt für jede Runde: ein gemeinsamer Zeiger, den alle bestätigen, oder geheime Einzeltipps. Bei Einzeltipps zählt der Durchschnitt ihrer Punkte.',
        'Wettkampf (ab 3 Personen): Alle tippen geheim und behalten ihre Punkte. Wer den Hinweis gibt, bekommt den Durchschnitt der abgegebenen Tipps. Die meisten Punkte gewinnen.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Alle geben gleich oft einen Hinweis: bei 2 bis 3 Personen je dreimal, bei 4 bis 6 je zweimal, bei 7 bis 10 je einmal.',
        'Neue Leute können zwischen den Runden dazukommen. Sie geben weniger Hinweise.',
      ],
    },
  ],
}
