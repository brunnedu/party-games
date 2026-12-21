// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Feld wählen',
      text: 'Das Team am Zug wählt auf dem Brett eine Kategorie und eine Punktestufe. Die Frage erscheint auf dem Bildschirm.',
    },
    {
      title: 'Heimlich antworten',
      text: 'Beide Teams schreiben ihre Antwort auf dem Handy auf. Wenn die Zeit reicht, deckt die Spielleitung beide Antworten gemeinsam auf.',
    },
    {
      title: 'Punkte und weiter',
      text: 'Die Spielleitung zeigt die Lösung und wertet. Danach wählt das andere Team das nächste Feld.',
    },
  ],
  sections: [
    {
      title: 'Die Geräte',
      items: [
        'Bildschirm: zeigt Brett, Frage, Zeit und Punkte, zum Beispiel auf dem Fernseher.',
        'Spielleitung (freiwillig): sieht Lösungen und Notizen und steuert das Spiel. Ohne Spielleitung steuert der Bildschirm.',
        'Team A und Team B: je mindestens ein Handy. Mehrere Handys pro Team sind erlaubt.',
        'Wer den Raum verlässt, kann später mit seiner Rolle wieder dazukommen.',
      ],
    },
    {
      title: 'Punkte',
      items: [
        'Textfrage: Wer das Feld gewählt hat und richtig liegt, bekommt alle Punkte. Das andere Team bekommt bei einer richtigen Antwort die Hälfte.',
        'Schätzfrage: Beide schreiben eine Zahl. Liegen beide im Toleranzfenster, bekommt das nähere Team alle, das andere die Hälfte. Liegt nur eines im Fenster, bekommt es alle Punkte. Liegt keines drin, bekommt das nähere die Hälfte. Bei Gleichstand gewinnt das Team, das das Feld gewählt hat.',
        'Aufgabe: Beide Teams lösen sie, die Spielleitung gibt jedem Team nichts, die Hälfte oder alles.',
        'Halbe Punkte werden auf 50 gerundet.',
      ],
    },
    {
      title: 'Zeit und Aufdecken',
      items: [
        'Die Zeit startet nur auf Knopfdruck und erzwingt nichts. Ein Ton und ein Blinken sagen, dass sie um ist.',
        'Die Handys bleiben offen, bis die Spielleitung aufdeckt. So kann sie Teams noch ein paar Sekunden mehr geben.',
        'Die Spielleitung kann die letzte Wertung rückgängig machen und Punkte um 50 korrigieren.',
      ],
    },
    {
      title: 'Die Fragen',
      items: [
        'Alle Fragen kommen aus einer Config-Datei (JSON), die der Host in der Lobby einfügt. Die App hat keine eigenen Fragen.',
      ],
    },
  ],
}
