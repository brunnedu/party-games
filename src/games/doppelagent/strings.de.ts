// All "Doppelagent" text. Swiss spelling: "ss" instead of the sharp s.
export const s = {
  name: 'Doppelagent',
  description:
    'Zu zweit gegen die Zeit: Findet mit Ein-Wort-Hinweisen alle Agenten und meidet die Attentäter.',
  playersLabel: '2 Personen',

  turnsTitle: 'Züge',
  turnsHelp: 'Standard sind 9 Züge. Mit 10 oder 11 wird es etwas leichter.',
  turnsGuest: 'Der Host wählt die Anzahl Züge.',

  turnsLeft: (n: number) => (n === 1 ? 'Letzter Zug' : `Noch ${n} Züge`),
  suddenDeath: 'Letzte Chance',
  foundCount: (n: number) => `Gefunden: ${n} von 15`,

  firstClue: 'Wer zuerst einen Hinweis hat, beginnt.',
  yourClue: 'Du gibst den Hinweis',
  clueWord: 'Dein Hinweis',
  clueNumber: 'Zahl',
  numberLabel: 'Anzahl gemeinter Wörter',
  send: 'Senden',
  spokenHelp: (name: string) => `Oder sag ihn einfach laut: ${name} kann dann direkt raten.`,

  waitingForClue: (name: string) =>
    `${name} gibt den Hinweis. Hast du ihn gehört, rate direkt los.`,
  clueOf: (name: string) => `Hinweis von ${name}`,
  yourOwnClue: 'Dein Hinweis',
  typed: (word: string, n: number) => `${word}, ${n}`,
  spokenClueFrom: (name: string) => `${name} hat den Hinweis mündlich gegeben.`,
  youSpoke: 'Mündlich gegeben.',
  partnerGuesses: (name: string) => `${name} rät. Verrate nichts, auch nicht mit deinem Gesicht!`,

  tapWord: 'Tippe auf ein Wort',
  hold: (word: string) => `Halten: ${word}`,
  holdLonger: 'Länger halten',
  holdLabel: (word: string) => `${word} raten`,
  confirmGuess: (word: string) => ({
    title: `«${word}» raten?`,
    text: 'Ein Tipp kann nicht zurückgenommen werden.',
    confirmLabel: 'Raten',
  }),
  stop: 'Fertig',
  stopHelp: '«Fertig» geht erst nach einem richtigen Tipp.',

  suddenGuess: 'Keine Hinweise mehr. Jeder falsche Tipp verliert. Besprecht euch nicht!',
  suddenWait: (name: string) => `Nur noch ${name} hat Wörter zu finden.`,

  yourWordsDone: (name: string) =>
    `Alle deine grünen Wörter sind gefunden. Ab jetzt gibt nur noch ${name} Hinweise.`,
  partnerWordsDone: (name: string) =>
    `Alle grünen Wörter von ${name} sind gefunden. Ab jetzt gibst nur noch du Hinweise.`,

  you: 'Du',
  lastGuess: (who: string, word: string, result: string) => `${who}: ${word} – ${result}`,
  results: { g: 'grün ✓', n: 'unbeteiligt', a: 'Attentäter!' },
  triedYou: '✋ du',
  triedPartner: '✋ Partner',
  triedBoth: '✋ beide',

  showKey: 'Meinen Schlüssel zeigen',
  hideKey: 'Meinen Schlüssel verbergen',
  myKey: 'Dein Schlüssel',
  keyOf: (name: string) => `Schlüssel von ${name}`,
  /** Read out with a word, so that colour is not the only sign. */
  cardState: { g: 'grün', a: 'Attentäter', found: 'gefunden' },

  history: 'Bisherige Züge',
  turnNo: (n: number) => `Zug ${n}`,
  spokenShort: 'mündlich',
  noGuessYet: 'noch kein Tipp',

  won: 'Ihr habt gewonnen!',
  lost: 'Ihr habt verloren.',
  reasons: {
    all_found: 'Alle 15 Agenten sind gefunden.',
    assassin: 'Ihr seid an einen Attentäter geraten.',
    sudden_death: 'In der letzten Chance war ein Tipp falsch.',
    left: 'Das Spiel ist zu Ende, weil jemand gegangen ist.',
  },
  turnsUsed: (used: number, of: number) => `${used} von ${of} Zügen gebraucht.`,
  endKeys: 'Auf dem Brett seht ihr jetzt beide Schlüssel.',
  again: 'Nochmal spielen',
  toLobby: 'Zurück zur Lobby',
  waitingForRematch: 'Der Host kann eine neue Runde starten.',

  hostTools: 'Host-Optionen',
  abort: 'Spiel abbrechen',
  confirmAbort: {
    title: 'Spiel abbrechen?',
    text: 'Alle kehren zur Lobby zurück. Das Spiel geht verloren.',
    confirmLabel: 'Spiel abbrechen',
  },

  unknownPlayer: 'Partner',
}
