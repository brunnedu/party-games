// All "Tüüfgang" text. Swiss spelling: "ss" instead of the sharp s.

export const s = {
  name: 'Tüüfgang',
  description: 'Zu zweit von leichten zu tiefen Fragen: Lernt euch besser kennen.',
  playersLabel: '2 Personen',

  depths: ['Schnorcheln', 'Tauchen', 'Tiefsee'],
  progress: (turn: number) => `Frage ${turn} von 5`,

  pickTitle: (name: string) => `Such eine Frage für ${name} aus`,
  picking: (name: string) => `${name} sucht eine Frage für dich aus …`,
  swap: 'Andere Frage',

  youFirst: (name: string) => `Du antwortest zuerst, dann ${name}.`,
  otherFirst: (name: string) => `${name} antwortet zuerst, dann du. Lies die Frage vor.`,
  next: 'Weiter',
  nextHelp: 'Erst tippen, wenn ihr beide fertig seid.',

  pauseTitle: 'Kurz auftauchen',
  pauses: [
    'Sagt euch je etwas, das euch heute am Gegenüber gefallen hat.',
    'Erzählt euch je, worauf ihr euch in nächster Zeit am meisten freut.',
  ],
  deeper: 'Tiefer gehen',

  gazeTitle: 'Zum Schluss',
  gazeText: 'Wenn ihr mögt: Schaut euch eine Minute lang in die Augen, ohne zu reden. Lachen ist erlaubt.',
  startTimer: 'Minute starten',
  timeLeft: (seconds: number) => `Noch ${seconds} Sekunden`,
  timeUp: 'Die Minute ist um.',
  finish: 'Auftauchen',

  over: 'Wieder an der Oberfläche',
  overText: 'Schön, dass ihr euch Zeit genommen habt.',
  endedEarly: 'Dein Gegenüber ist gegangen.',
  again: 'Nochmal tauchen',
  toLobby: 'Zurück zur Lobby',
  waitingForRematch: 'Der Host kann eine neue Runde starten.',
  oldApp: 'Diese Frage kennt dein Handy noch nicht. Lade die Seite neu.',

  hostTools: 'Host-Optionen',
  abort: 'Spiel abbrechen',
  confirmAbort: {
    title: 'Spiel abbrechen?',
    text: 'Ihr kehrt zur Lobby zurück.',
    confirmLabel: 'Spiel abbrechen',
  },

  unknownPlayer: 'dein Gegenüber',
}
