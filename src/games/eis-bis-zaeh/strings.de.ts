// All "Eis bis Zäh" text. Swiss spelling: "ss" instead of the sharp s.
export const s = {
  name: 'Eis bis Zäh',
  description:
    'Jede Antwort passt zu einer geheimen Zahl von 1 bis 10. Bringt der Käpten sie in die richtige Reihenfolge?',

  decksTitle: 'Fragen',
  decks: { classic: 'Klassisch', adult: '18+', mixed: 'Beides' },
  decksHelp: {
    classic: 'Fragen für alle Runden.',
    adult: 'Derbe und schlüpfrige Fragen für Erwachsene.',
    mixed: 'Klassische und 18+-Fragen gemischt.',
  },

  browse: 'Fragen stöbern',
  pick: 'Frage aussuchen',
  questions: 'Fragen',
  random: '🎲 Zufällige Frage',
  all: 'Alle',
  favorites: (n: number) => `★ Favoriten (${n})`,
  search: 'Suchen',
  addFavorite: 'Als Favorit merken',
  removeFavorite: 'Aus den Favoriten entfernen',
  played: 'schon gespielt',
  adultTag: '18+',
  noMatches: 'Keine passende Frage.',
  noFavorites: 'Noch keine Favoriten. Tippe bei einer Frage auf den Stern.',
  iAmCaptain: 'Ich bin Käpten',
  roundRunning: (name: string) => `${name} ist Käpten, die Runde läuft.`,
  backToRound: 'Zur Runde',

  round: (n: number) => `Runde ${n}`,
  total: (unicorns: number, poops: number) => `🦄 ${unicorns} · 💩 ${poops}`,
  totalLabel: (unicorns: number, poops: number) => `${unicorns} Einhörner, ${poops} Häufchen`,

  firstCaptain: 'Wer wird Käpten?',
  nextCaptain: 'Wer ist als Nächstes Käpten?',
  captainHelp: 'Wer eine gute Frage hat, schnappt sich das Amt.',
  neverCaptain: (names: string) => `Noch nie Käpten: ${names}`,
  ownQuestion: 'Eigene Frage',
  ownQuestionLabel: 'Deine Frage (freiwillig)',
  ownQuestionPlaceholder: 'Eintippen oder vorlesen',
  ownQuestionNoText: 'Eigene Frage. Hört dem Käpten zu!',

  youAreCaptain: 'Du bist Käpten!',
  isCaptain: (name: string) => `${name} ist Käpten`,
  holdForNumber: 'Gedrückt halten für deine Zahl',
  yourNumber: 'Deine Zahl',
  noNumber: 'Du spielst ab der nächsten Runde mit.',

  orderTitle: 'Reihenfolge der Antworten',
  captainStarts:
    'Du fängst an. Haben alle geantwortet, deckst du von der tiefsten zur höchsten Zahl auf. Halte dafür «Aufdecken» gedrückt.',
  playersAnswer: (name: string) => `${name} fängt an, dann geht es der Reihe nach.`,
  captainTag: 'Käpten',
  reveal: 'Aufdecken',
  holdLonger: 'Halten!',
  confirmReveal: (name: string, self: boolean) => ({
    title: self ? 'Deine Zahl aufdecken?' : `${name} aufdecken?`,
    text: 'Das lässt sich nicht rückgängig machen.',
    confirmLabel: 'Aufdecken',
  }),

  answerLabel: 'Deine Antwort eintippen (freiwillig)',
  answerPlaceholder: 'Oder einfach laut sagen',
  showAll: 'Allen zeigen',
  changeAnswer: 'Antwort ändern',
  removeAnswer: 'Antwort entfernen',
  answerShown: 'Alle sehen deine Antwort.',

  revealedTitle: 'Aufgedeckt',
  mistake: 'Häufchen',
  correct: 'Einhorn',

  cancelRound: 'Runde abbrechen',
  confirmCancelRound: {
    title: 'Runde abbrechen?',
    text: 'Sie zählt nicht. Danach kann jemand neu Käpten werden.',
    confirmLabel: 'Runde abbrechen',
  },

  perfect: 'Perfekt sortiert!',
  roundMistakes: (n: number) => `${n} Häufchen in dieser Runde`,

  joinNow: (code: string) => `Jetzt können neue Leute beitreten. Raumcode: ${code}`,

  gameOver: 'Spiel vorbei!',
  roundsPlayed: (n: number) => `${n} ${n === 1 ? 'Runde' : 'Runden'} gespielt`,
  history: 'Alle Runden',
  playAgain: 'Zurück zur Lobby',
  waitingForRematch: 'Der Host kann euch zurück in die Lobby bringen.',

  hostTools: 'Host-Optionen',
  finish: 'Spiel beenden',
  confirmFinish: {
    title: 'Spiel beenden?',
    text: 'Alle sehen die Bilanz. Eine laufende Runde zählt nicht.',
    confirmLabel: 'Beenden',
  },

  unknownPlayer: 'Ehemalige Person',
}
