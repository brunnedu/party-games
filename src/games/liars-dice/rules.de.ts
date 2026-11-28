// The short rules shown in the app. Change them together with the game's rules.
import type { Rules } from '../../core/game'

export const rules: Rules = {
  steps: [
    {
      title: 'Würfeln',
      text: 'Alle würfeln. Du siehst nur deine eigenen Würfel.',
    },
    {
      title: 'Bieten',
      text: 'Bietet reihum laut auf die Würfel aller, zum Beispiel «mindestens drei Vieren».',
    },
    {
      title: 'Anzweifeln',
      text: 'Glaubst du dem Gebot vor dir nicht, zweifelst du es an, wenn du an der Reihe bist. Dann werden alle Würfel aufgedeckt.',
    },
  ],
  sections: [
    {
      title: 'Bieten',
      items: [
        'Jedes Gebot braucht mehr Würfel, oder gleich viele mit höherer Zahl.',
        'Einsen zählen nur als Einsen. Sie sind keine Joker.',
        'Ein Gebot «genau so viele» gibt es nicht.',
      ],
    },
    {
      title: 'Wer verliert?',
      items: [
        'Stimmt das angezweifelte Gebot, verliert die zweifelnde Person einen Würfel. Sonst verliert ihn die Person, die geboten hat.',
        'Die zweifelnde Person oder der Host tippt die Entscheidung ein. Bis zur nächsten Runde kann man sie ändern.',
        'Wer verloren hat, beginnt die nächste Runde. Wer keine Würfel mehr hat, scheidet aus, dann beginnt die nächste Person.',
        'Wer als Letzte oder Letzter noch Würfel hat, gewinnt.',
      ],
    },
    {
      title: 'Gut zu wissen',
      items: [
        'Der Host legt vor dem Start die Sitzreihenfolge und 1 bis 6 Würfel pro Person fest.',
        'Während eines Spiels kann niemand neu dazukommen.',
      ],
    },
  ],
}
