// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Geheime Rollen',
      text: 'Alle bekommen heimlich eine Rolle. Einige sind Werwölfe, die anderen gehören zum Dorf.',
    },
    {
      title: 'Nachts jagen die Wölfe',
      text: 'Alle schliessen die Augen. Töne sagen, wer sie öffnet: erst die Werwölfe, dann Seher und Hexe.',
    },
    {
      title: 'Tagsüber stimmt das Dorf ab',
      text: 'Am Morgen ertönt ein Klang. Ihr seht, wer gestorben ist, diskutiert und wählt, wer das Dorf verlassen muss.',
    },
  ],
  sections: [
    {
      title: 'Ziel',
      items: [
        'Das Dorf gewinnt, wenn alle Werwölfe weg sind.',
        'Die Werwölfe gewinnen, wenn sie so viele sind wie alle anderen zusammen.',
      ],
    },
    {
      title: 'Die Rollen',
      items: [
        'Dorfbewohner: keine besondere Kraft.',
        'Werwolf: sucht nachts mit den anderen Werwölfen ein Opfer.',
        'Seher: erfährt jede Nacht, ob eine Person ein Werwolf ist.',
        'Hexe: ein Heiltrank (rettet das Opfer der Werwölfe) und ein Gifttrank, jeder nur einmal.',
        'Jäger: nimmt beim Tod eine Person mit.',
        'Wer stirbt, zeigt seine Rolle. Der Host kann Seher, Hexe und Jäger in der Lobby ausschalten.',
      ],
    },
    {
      title: 'Die Nacht',
      items: [
        'Alle schliessen die Augen. Nach 5 Sekunden leuchtet das Handy der Werwölfe: Sie öffnen die Augen und wählen lautlos dasselbe Opfer.',
        'Ein Ton auf allen Handys: Die Werwölfe schliessen die Augen, der Seher öffnet sie und prüft eine Person.',
        'Zwei Töne: Der Seher schliesst die Augen, die Hexe öffnet sie und entscheidet über ihre Tränke.',
        'Der lange Klang: Alle öffnen die Augen, es ist Morgen.',
        'Seher und Hexe werden auch aufgerufen, wenn es sie nicht mehr gibt, damit niemand es merkt.',
      ],
    },
    {
      title: 'Die Abstimmung',
      items: [
        'Alle Lebenden wählen geheim. Danach seht ihr, wer wen gewählt hat.',
        'Bei Gleichstand gibt es eine Stichwahl. Bei erneutem Gleichstand geht niemand.',
        'Wer ausgeschieden ist, schaut zu, sieht alle Rollen und schweigt.',
        'Verlässt jemand den Raum, endet das Spiel.',
      ],
    },
  ],
}
