// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Zwei geheime Schlüssel',
      text: 'Ihr seht beide dieselben 25 Wörter. Dein Schlüssel zeigt 9 grüne Wörter und 3 Attentäter, der andere Schlüssel ist ein anderer. Zusammen müsst ihr alle 15 grünen Wörter finden.',
    },
    {
      title: 'Hinweis geben',
      text: 'Abwechselnd gibt eine Person ein Wort und eine Zahl: Wie viele ihrer grünen Wörter passen dazu? Tippe den Hinweis ein oder sag ihn laut.',
    },
    {
      title: 'Raten',
      text: 'Die andere Person rät. Es zählt nur der Schlüssel von der Person, die den Hinweis gab. Grün: weiterraten oder «Fertig». Unbeteiligt: Der Zug ist vorbei. Attentäter: Ihr verliert beide.',
    },
  ],
  sections: [
    {
      title: 'Raten',
      items: [
        'Wurde der Hinweis laut gesagt, rate einfach los. In der App muss niemand etwas bestätigen.',
        'Du musst mindestens einmal raten. Solange du richtig liegst, darfst du weiterraten, auch über die Zahl hinaus.',
        'Du darfst auch Wörter zu früheren Hinweisen raten.',
        'Ein unbeteiligtes Wort ist nur für die Person erledigt, die es geraten hat. Für die andere kann es grün oder ein Attentäter sein. Haben es beide geraten, ist es raus.',
        'Von deinen 3 Attentätern ist einer auf dem anderen Schlüssel grün: Den musst du finden.',
      ],
    },
    {
      title: 'Regeln für Hinweise',
      items: [
        'Ein einziges Wort, und es zählt die Bedeutung, nicht die Buchstaben oder die Position.',
        'Kein Wort, das noch im Spiel ist, und kein Teil davon. Die App prüft bei getippten Hinweisen nur das Offensichtliche. Den Rest prüft ihr selbst.',
        'Die Zahl 0 ist erlaubt. Auch dann muss mindestens einmal geraten werden.',
        'Verratet nichts über euren Schlüssel, auch nicht mit Kommentaren.',
      ],
    },
    {
      title: 'Ende',
      items: [
        'Jeder Zug zählt, egal wie er endet. Sind alle grünen Wörter einer Person gefunden, gibt nur noch die andere Hinweise.',
        'Sind die Züge aufgebraucht, kommt die letzte Chance: Ohne neue Hinweise dürft ihr in beliebiger Reihenfolge weiterraten, ohne euch abzusprechen. Ein einziger falscher Tipp verliert.',
        'Wer den Raum verlässt, beendet das Spiel. Neu laden ist kein Problem.',
      ],
    },
  ],
}
