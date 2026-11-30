// All "Gspängschtli" text. Swiss spelling: "ss" instead of the sharp s.
import type { Kind, Outcome } from './api'

const one = (kind: Kind) => (kind === 'good' ? 'gutes' : 'böses')

export const s = {
  name: 'Gspängschtli',
  description:
    'Gut oder böse? Nur du weisst es von deinen Gspängschtli. Bluff dein Gegenüber und bring ein gutes hinaus.',
  playersLabel: '2 Personen',

  chooseTitle: 'Wähle deine 4 guten',
  chosen: (n: number) => `${n} von 4 gewählt. Die anderen sind böse.`,
  chooseHint: 'Tippe auf deine Startfelder.',
  random: 'Zufällig',
  ready: 'Bereit',
  waitingTitle: 'Bereit!',
  waitingFor: (name: string) => `${name} stellt noch auf …`,
  change: 'Aufstellung ändern',
  partnerReady: (name: string) => `${name} ist bereit.`,

  yourTurn: 'Du bist dran',
  turnOf: (name: string) => `${name} ist dran`,
  moveRule: 'Ein Feld weit, nicht schräg.',
  youTook: (kind: Kind, name: string) => `Du hast ein ${one(kind)} Gspängschtli von ${name} gefangen.`,
  tookYours: (kind: Kind, name: string) => `${name} hat dein ${one(kind)} Gspängschtli gefangen.`,
  tapOwn: 'Tippe auf eines deiner Gspängschtli.',
  tapTarget: 'Tippe auf ein markiertes Feld.',
  exitOpen: 'Der Pfeil führt hinaus: Damit gewinnst du.',

  takenBy: (name: string) => `Von ${name} gefangen`,
  takenByYou: 'Von dir gefangen',
  /** Read out for the little pictures. */
  tally: (good: number, bad: number) => `${good} von 4 guten, ${bad} von 4 bösen`,

  exit: (side: 'left' | 'right') => `Ausgang ${side === 'left' ? 'links' : 'rechts'}`,
  /** Read out for a square. */
  square: (row: number, column: number, content: string) =>
    `Reihe ${row}, Spalte ${column}: ${content}`,
  empty: 'leer',
  yourGhost: (kind: Kind | null) =>
    kind ? `dein ${one(kind)} Gspängschtli` : 'dein Gspängschtli',
  theirGhost: (kind: Kind | null) =>
    kind ? `fremdes ${one(kind)} Gspängschtli` : 'fremdes Gspängschtli',
  goodSetup: 'Startfeld, gut',
  openSetup: 'Startfeld',
  badSetup: 'Startfeld, böse',

  offerDraw: 'Unentschieden anbieten',
  offered: (name: string) => `Du hast ${name} ein Unentschieden angeboten.`,
  withdraw: 'Zurückziehen',
  offer: (name: string) => `${name} bietet Unentschieden an.`,
  offerHelp: 'Ziehst du einfach weiter, gilt das als Nein.',
  accept: 'Annehmen',
  decline: 'Ablehnen',
  confirmAccept: {
    title: 'Unentschieden annehmen?',
    text: 'Damit ist das Spiel zu Ende.',
    confirmLabel: 'Annehmen',
  },

  won: 'Du hast gewonnen!',
  lost: 'Du hast verloren.',
  drawn: 'Unentschieden',
  over: 'Spiel zu Ende',
  reason: (reason: Outcome['reason'], won: boolean, name: string) =>
    ({
      good_captured: won
        ? `Du hast alle 4 guten von ${name} gefangen.`
        : `${name} hat alle deine 4 guten gefangen.`,
      bad_captured: won
        ? `${name} hat alle deine 4 bösen gefangen.`
        : `Du hast alle 4 bösen von ${name} gefangen.`,
      escaped: won
        ? 'Dein gutes Gspängschtli ist entkommen.'
        : `Ein gutes Gspängschtli von ${name} ist entkommen.`,
      draw: 'Ihr habt euch geeinigt.',
      left: 'Jemand ist gegangen.',
    })[reason],
  revealed: (name: string) => `Auf grauen Feldern: die Gspängschtli von ${name}.`,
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

  /** After the other one left. Must fit "von …". */
  unknownPlayer: 'deinem Gegenüber',
}
