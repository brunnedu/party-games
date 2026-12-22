// All "Schlossknacker" text. Swiss spelling: "ss" instead of the sharp s.
export const s = {
  name: 'Schlossknacker',
  description: 'Knackt den geheimen Farbcode. Wer braucht am wenigsten Versuche?',

  makerTitle: 'Wer macht die Codes?',
  makers: {
    player: 'Eine Person',
    circle: 'Alle für jemanden',
    app: 'Die App',
  },
  makerHelp: {
    player: 'Eine Person macht den Code, alle anderen knacken ihn. Reihum.',
    circle: 'Jede Person macht einen Code für eine andere und knackt selbst einen.',
    app: 'Die App würfelt einen Code, alle knacken denselben.',
  },

  round: (n: number) => `Runde ${n}`,
  colors: ['Rot', 'Blau', 'Grün', 'Gelb', 'Lila', 'Orange'],
  emptySlot: (n: number) => `Stelle ${n}: leer`,
  filledSlot: (n: number, color: string) => `Stelle ${n}: ${color}, zum Entfernen tippen`,
  hint: (exact: number, near: number) =>
    `${exact} am richtigen Platz, ${near} richtige Farbe am falschen Platz`,
  legendExact: 'richtiger Platz',
  legendNear: 'Farbe stimmt, Platz falsch',

  makeFor: (name: string) => `Dein Code für ${name}`,
  makeForAll: 'Dein Code für alle',
  makeHelp: 'Vier Farben, auch mehrmals dieselbe.',
  random: 'Würfeln',
  lockCode: 'Code festlegen',
  changeCode: 'Code ändern',
  yourCode: 'Dein Code',
  waitingForCodes: (n: number) =>
    n === 1 ? 'Ein Code fehlt noch.' : `${n} Codes fehlen noch.`,
  waitingForMaker: (name: string) => `${name} macht den Code.`,
  fill: 'Fehlende Codes würfeln',
  confirmFill: {
    title: 'Codes würfeln?',
    text: 'Fehlende Codes bestimmt die App, und es geht los.',
    confirmLabel: 'Würfeln',
  },

  yourLock: 'Dein Schloss',
  codeBy: (name: string) => `Code von ${name}`,
  guessNo: (n: number, max: number) => `Versuch ${n} von ${max}`,
  guess: 'Probieren',
  solved: (n: number) => (n === 1 ? 'Geknackt im 1. Versuch!' : `Geknackt in ${n} Versuchen!`),
  failed: 'Keine Versuche mehr.',
  youMade: 'Du hast den Code gemacht. Schau den anderen zu.',
  waitingForOthers: 'Warte, bis alle fertig sind.',
  others: 'Die anderen',
  tries: (n: number) => (n === 1 ? '1 Versuch' : `${n} Versuche`),
  best: 'Bester',
  done: 'geknackt',
  out: 'nicht geknackt',

  result: 'Rangliste der Runde',
  theCode: 'Der Code war',
  showGuesses: 'Versuche zeigen',
  points: (n: number) => `+${n}`,
  total: 'Gesamtstand',
  nextRound: 'Nächste Runde',
  waitingForNext: 'Der Host startet die nächste Runde.',

  hostTools: 'Host-Optionen',
  endRound: 'Runde beenden',
  confirmEndRound: {
    title: 'Runde beenden?',
    text: 'Wer noch rät, hat das Schloss nicht geknackt.',
    confirmLabel: 'Beenden',
  },
  endGame: 'Spiel beenden',
  confirmEndGame: {
    title: 'Spiel beenden?',
    text: 'Alle kommen zurück in die Lobby. Die Punkte gehen verloren.',
    confirmLabel: 'Beenden',
  },
  unknownPlayer: 'Jemand',
}
