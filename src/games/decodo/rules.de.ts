// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Hinweise geben',
      text: 'Jedes Team hat vier geheime Wörter, nummeriert von 1 bis 4. Pro Team bekommt eine Person einen Code aus drei verschiedenen Zahlen und gibt zu jedem dieser Wörter einen Hinweis.',
    },
    {
      title: 'Code knacken',
      text: 'Dein Team errät den eigenen Code, ohne die Person, die die Hinweise gab. Ab Runde 2 versucht das andere Team, ihn abzufangen.',
    },
    {
      title: 'Aufdecken',
      text: 'Beide Tipps und der Code werden gezeigt. Alle Hinweise stehen auf dem Notizblatt: So kommt ihr den Wörtern der anderen auf die Spur.',
    },
  ],
  sections: [
    {
      title: 'Gewinnen und verlieren',
      items: [
        'Zwei abgefangene Codes: Euer Team gewinnt.',
        'Zweimal den eigenen Code falsch geraten: Euer Team verliert.',
        'Geprüft wird nach jeder ganzen Runde. Nach spätestens 8 Runden ist Schluss.',
        'Gleichstand ist, wenn ein Team beides hat, beide Teams gleichzeitig so weit sind oder nach Runde 8 noch keines. Dann zählt +1 pro abgefangenem Code und −1 pro Missverständnis. Steht es dann noch gleich, rät jedes Team die vier Wörter des anderen. Bleibt es gleich, gewinnen beide.',
      ],
    },
    {
      title: 'Regeln für Hinweise',
      items: [
        'Es zählt die Bedeutung, nicht Schreibweise, Aussprache oder Position. Nichts Privates.',
        'Kein Hinweis zweimal pro Team in einem Spiel, und nie eines der Codewörter.',
        'Wenn ihr summt oder etwas vormacht, tippt ein kurzes Stichwort ein.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Die Person, die die Hinweise gibt, wechselt jede Runde.',
        'Hat ein Team abgegeben, läuft für das andere eine Uhr von 30 Sekunden. Sie warnt nur und schneidet niemanden ab.',
        'Während eines Spiels kann niemand neu dazukommen.',
      ],
    },
  ],
}
