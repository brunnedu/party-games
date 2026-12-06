// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Figuren verteilen',
      text: 'Gebt einander Figuren. Du siehst alle ausser deiner eigenen.',
    },
    {
      title: 'Fragen stellen',
      text: 'Findet mit Ja-Nein-Fragen heraus, wer ihr seid. Notizen helfen dabei.',
    },
    {
      title: 'Auflösen',
      text: 'Sag deine Vermutung laut und tippe «Ich hab’s!». Jemand anderes bestätigt.',
    },
  ],
  sections: [
    {
      title: 'Figuren',
      items: [
        'Welche Figuren erlaubt sind, macht ihr selbst ab.',
        'Vor dem Start der Fragen kann man Figuren noch ändern oder löschen, danach nicht mehr.',
      ],
    },
    {
      title: 'Punkte',
      items: [
        'Je früher du löst, desto besser: 1 Punkt für jede Person hinter dir.',
        'Wer aufgibt oder nicht löst, bekommt keine Punkte.',
        'Dein Platz zählt ab dem Tippen auf «Ich hab’s!», nicht ab der Bestätigung.',
      ],
    },
  ],
}
