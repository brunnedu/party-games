// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Wörter eingeben',
      text: 'Alle geben geheim eigene Wörter ein, auf dem eigenen oder einem geliehenen Handy. Ideal sind etwa 20 bis 30 Wörter.',
    },
    {
      title: 'Spielen',
      text: 'Das Spielhandy geht reihum, abwechselnd zwischen den Teams. In 60 Sekunden bringst du dein Team dazu, möglichst viele Wörter zu erraten.',
    },
    {
      title: 'Fünf Phasen',
      text: 'Jede Phase nutzt alle Wörter einmal: Erklären, Ein Wort, Pantomime, Standbild, Geräusch.',
    },
  ],
  sections: [
    {
      title: 'Die fünf Phasen',
      items: [
        'Erklären: ohne das Wort oder Teile davon, auch keine verwandten Wörter oder Übersetzungen.',
        'Ein Wort: nur ein einziges Wort, keine Gesten.',
        'Pantomime: vorspielen, ohne Geräusche und ohne auf Dinge zu zeigen.',
        'Standbild: eine einzige Pose, die du nicht mehr änderst. Keine Geräusche.',
        'Geräusch: nur Geräusche, keine Wörter und Gesten. Summen ist erlaubt.',
      ],
    },
    {
      title: 'Punkte und Züge',
      items: [
        'Jedes erratene Wort gibt einen Punkt. Raten darf man beliebig oft.',
        'Wörter kann man nicht überspringen. Was am Ende der Zeit offen ist, kommt zurück in den Topf.',
        'Sind die Wörter einer Phase aufgebraucht, spielt dieselbe Person mit der restlichen Zeit in der nächsten Phase weiter.',
        'Nach dem Zug kannst du die Wörter der zuletzt gespielten Phase korrigieren, bevor du auf «Weitergeben» tippst.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Ihr braucht mindestens 4 Personen in zwei Teams und sitzt abwechselnd. Wer in welchem Team ist, merkt ihr euch selbst.',
        'Ein verbundenes Handy reicht. Der Host prüft, ob alle ihre Wörter eingegeben haben.',
      ],
    },
  ],
}
