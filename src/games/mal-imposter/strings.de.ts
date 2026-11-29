// All Mal-Imposter text. Swiss spelling: "ss" instead of the sharp s.
export const s = {
  name: 'Mal-Imposter',
  description:
    'Bluffspiel mit Zeichnen: Alle malen am selben Bild, aber eine Person kennt das Wort nicht.',

  round: (n: number) => `Runde ${n}`,
  category: 'Kategorie',

  holdToReveal: 'Halten: deine Rolle',
  youAreImposter: 'Du bist der Imposter!',

  yourTurn: 'Du bist dran!',
  theirTurn: (name: string) => `${name} zeichnet`,
  lineNo: (n: number) => `${n}. von 2 Linien`,
  next: (name: string) => `Danach: ${name}`,
  youAreNext: 'Danach du',
  drawHelp: 'Eine Linie: Finger aufsetzen, zeichnen, loslassen.',
  keep: 'Passt',
  redo: 'Nochmal',
  onlyYouSee: 'Die anderen sehen die Linie erst nach «Passt».',
  drawingLabel: (lines: number) =>
    `Gemeinsame Zeichnung mit ${lines} ${lines === 1 ? 'Linie' : 'Linien'}`,
  showLines: (name: string) => `Linien von ${name} zeigen`,
  legendHelp: 'Halte einen Namen, um nur diese Linien zu sehen.',

  voteTitle: 'Wer ist der Imposter?',
  voteHelp: 'Redet darüber. Bis zur letzten Stimme könnt ihr eure ändern.',
  runoffTitle: 'Gleichstand! Stichwahl',
  runoffHelp: 'Stimmt nochmals ab. Bei erneutem Gleichstand entkommt der Imposter.',
  vote: 'Stimme abgeben',
  changeVote: 'Stimme ändern',
  votedFor: (name: string) => `Deine Stimme: ${name}`,
  votesIn: (n: number, total: number) => `${n} von ${total} haben abgestimmt`,
  firstVote: 'Erste Abstimmung',
  votes: 'Stimmen',
  votedLine: (voter: string, target: string) => `${voter} → ${target}`,

  caught: (name: string) => `Erwischt! ${name} ist der Imposter.`,
  sayGuess: (judge: string) =>
    `Letzte Chance: Sag laut, was das Geheimwort ist. Danach deckt ${judge} es auf.`,
  revealAfterGuess: (name: string) =>
    `${name} rät jetzt laut. Deck das Wort erst danach auf. Du entscheidest.`,
  listen: (name: string, judge: string) =>
    `${name} darf noch laut raten. Verratet nichts! Danach deckt ${judge} das Wort auf.`,
  revealWord: 'Wort aufdecken',
  confirmReveal: (name: string) => ({
    title: 'Wort aufdecken?',
    text: `Hat ${name} schon geraten? Danach sehen alle das Wort.`,
    confirmLabel: 'Aufdecken',
  }),
  theWordWas: 'Das Geheimwort',
  judgeNow: (name: string) => `Hat ${name} das Wort erraten?`,
  waitingForVerdict: (judge: string) => `${judge} entscheidet, ob der Tipp zählt.`,
  right: 'Richtig',
  wrong: 'Falsch',
  confirmRight: {
    title: 'Richtig geraten?',
    text: 'Der Imposter bekommt 1 Punkt.',
    confirmLabel: 'Ja, richtig',
  },
  confirmWrong: {
    title: 'Falsch geraten?',
    text: 'Alle anderen bekommen 1 Punkt.',
    confirmLabel: 'Ja, falsch',
  },

  wasImposter: (name: string) => `${name} war der Imposter.`,
  outcome: {
    escaped: 'Der Imposter ist entkommen!',
    caught_guessed: 'Erwischt, aber das Wort erraten!',
    caught_missed: 'Der Imposter ist entlarvt!',
    cancelled: 'Runde abgebrochen',
  },
  points: {
    escaped: (name: string) => `${name} bekommt 2 Punkte.`,
    caught_guessed: (name: string) => `${name} bekommt 1 Punkt.`,
    caught_missed: () => 'Alle anderen bekommen 1 Punkt.',
    cancelled: () => 'Diese Runde gibt es keine Punkte.',
  },
  accused: (name: string) => `Verdächtigt wurde ${name}.`,

  scores: 'Punktestand',
  nextRound: 'Nächste Runde',
  endGame: 'Spiel beenden',
  confirmEndGame: {
    title: 'Spiel beenden?',
    text: 'Danach seht ihr die Rangliste.',
    confirmLabel: 'Spiel beenden',
  },
  waitingForNext: 'Der Host startet die nächste Runde.',
  joinNow: (code: string) => `Jetzt können neue Leute beitreten. Raumcode: ${code}`,
  watching: 'Du spielst ab der nächsten Runde mit.',

  gameOver: 'Spiel vorbei!',
  winners: (names: string, several: boolean) => `${names} ${several ? 'gewinnen' : 'gewinnt'}!`,
  noWinner: 'Diesmal gab es keine Punkte.',
  playAgain: 'Zurück zur Lobby',
  waitingForRematch: 'Der Host kann euch zurück in die Lobby bringen.',

  hostTools: 'Host-Optionen',
  skipTurn: 'Zug überspringen (Person offline)',
  closeVoting: 'Ohne offline Personen auszählen',
  skipGuess: 'Tipp überspringen (Imposter offline)',
  newDeputy: 'Andere Person entscheiden lassen (offline)',
  cancelRound: 'Runde abbrechen (keine Punkte)',
  confirmCancelRound: {
    title: 'Runde abbrechen?',
    text: 'Für diese Runde gibt es keine Punkte.',
    confirmLabel: 'Runde abbrechen',
  },
  abort: 'Spiel abbrechen',
  confirmAbort: {
    title: 'Spiel abbrechen?',
    text: 'Alle kehren zur Lobby zurück. Die Punkte gehen verloren.',
    confirmLabel: 'Spiel abbrechen',
  },

  unknownPlayer: 'Ehemalige Person',
}
