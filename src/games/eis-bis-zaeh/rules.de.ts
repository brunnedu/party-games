// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Käpten werden',
      text: 'Wer will, sucht eine Frage aus und tippt auf «Ich bin Käpten». Dann bekommen alle eine geheime Zahl von 1 bis 10.',
    },
    {
      title: 'Antworten',
      text: 'Der Käpten fängt an, dann alle der Reihe nach. Jede Antwort passt auf der Skala zur eigenen Zahl.',
    },
    {
      title: 'Aufdecken',
      text: 'Der Käpten deckt die Zahlen einzeln auf, von der vermutlich tiefsten zur höchsten, und hält dafür «Aufdecken» gedrückt.',
    },
  ],
  sections: [
    {
      title: 'Antworten',
      items: [
        'Sagt sie laut, macht sie vor oder tippt sie ein. Tippen ist freiwillig.',
        'Nennt eure Zahl nicht und spielt nicht auf sie an.',
        'Ihr dürft eine Antwort wiederholen, aber nicht ändern. Eingetipptes lässt sich bis zum ersten Aufdecken korrigieren.',
      ],
    },
    {
      title: 'Einhörner und Häufchen',
      items: [
        'Jede aufgedeckte Zahl bringt ein Einhorn. Ist sie kleiner als die Zahl direkt davor, gibt es stattdessen ein Häufchen.',
        'Die erste Zahl einer Runde ist immer ein Einhorn.',
        'Es gibt kein festes Ende. Spielt, solange ihr mögt.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Alle können jederzeit in den Fragen stöbern und sich Favoriten merken.',
        'Der Host wählt klassische Fragen, 18+ oder beides, auch zwischen den Runden.',
        'Habt ihr eine eigene Frage, etwa von einer Spielkarte, nehmt «Eigene Frage».',
        'Bis zum ersten Aufdecken kann der Käpten die Runde abbrechen. Der Host kann das jederzeit.',
        'Neue Leute können zwischen den Runden dazukommen.',
      ],
    },
  ],
}
