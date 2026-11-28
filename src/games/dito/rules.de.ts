// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Antworten schreiben',
      text: 'Zu jeder Kategorie schreibt ihr drei Antworten, die möglichst viele andere auch haben. Legt sie in freie Felder eures Rasters.',
    },
    {
      title: 'Vorlesen',
      text: 'Reihum liest jemand eine offene Antwort vor. Wer dasselbe hat, kreist es ein, ebenso die vorlesende Person. Hat es sonst niemand, wird ihre Antwort durchgestrichen.',
    },
    {
      title: 'Punkte sammeln',
      text: 'Eingekreiste Antworten und volle Reihen und Spalten bringen Punkte. Nach drei Runden gewinnt, wer am meisten hat.',
    },
  ],
  sections: [
    {
      title: 'Punkte',
      items: [
        'Jede eingekreiste Antwort gibt 1 Punkt.',
        'Hat genau eine weitere Person dieselbe Antwort, bekommt ihr beide einen BFF-Stern. Er gibt 2 Punkte, zu dritt nur 1.',
        'Volle Reihen geben von oben 3, 2 und 1 Bonuspunkte, volle Spalten von links 1, 2 und 3.',
      ],
    },
    {
      title: 'Was gilt als gleich?',
      items: [
        'Ja: Mehrzahl, Gross- und Kleinschreibung, Tippfehler und Synonyme.',
        'Nein: Ober- oder Unterbegriffe und die andere Sprache (Englisch oder Deutsch).',
        'Passen zwei eigene Antworten, wird eine eingekreist und die andere durchgestrichen.',
        'Gegen Änderungen von anderen könnt ihr Einspruch erheben. Abgelehnt wird nur mit einer Mehrheit.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Jede Runde hat drei Kategorien. Ihr wählt sie abwechselnd aus je zwei Vorschlägen.',
        'Höchstens zwei Wörter pro Antwort, ausser bei Namen, festen Begriffen und Redewendungen. Keine Antwort zweimal in einer Runde. Schreibt Hochdeutsch.',
        'Eine Runde endet, sobald jemand keine offene Antwort mehr hat.',
      ],
    },
  ],
}
