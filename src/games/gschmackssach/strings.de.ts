// All "Gschmackssach" text. Swiss spelling: "ss" instead of the sharp s.
import type { Hit } from './table'
import type { TopicSet } from './topics'

export const s = {
  name: 'Gschmackssach',
  description: 'Wie gut kennt ihr euren Geschmack? Eins sortiert, das andere rät mit.',
  playersLabel: '2 Personen',

  setsTitle: 'Themen',
  sets: { k: 'Kennenlernen', p: 'Persönlich', d: 'Romantik', n: 'Was nervt?' } satisfies Record<TopicSet, string>,
  setsHelp: {
    k: 'Leicht, für alle.',
    p: 'Etwas tiefer: Was dir wichtig ist.',
    d: 'Schöne Momente zu zweit.',
    n: 'Ärgernisse, das Schlimmste zuoberst.',
  } satisfies Record<TopicSet, string>,
  setsHost: 'Wählt eins oder mehrere.',
  setsGuest: 'Der Host wählt.',
  sizeTitle: 'Dinge pro Thema',
  sizes: { 3: '3 Dinge', 5: '5 Dinge' },
  sizesHelp: { 3: 'Schnell und klar.', 5: 'Kniffliger.' },

  round: (n: number) => `Runde ${n} von 10`,
  points: (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`),

  yourTaste: 'Dein Geschmack',
  yourTasteHelp: (name: string) => `Sortiere, wie es dir passt. ${name} rät mit.`,
  guessTitle: (name: string) => `Wie sortiert ${name}?`,
  guessHelp: (name: string) => `Rate den Geschmack von ${name}, nicht deinen.`,
  tapHint: 'Tippe der Reihe nach: Zuerst, was zuoberst kommt.',
  tapAgain: 'Nochmal tippen entfernt die Zahl.',
  place: (n: number) => `Platz ${n}`,
  noPlace: 'noch ohne Platz',
  done: 'Fertig',
  waitingFor: (name: string) => `${name} sortiert noch …`,
  otherDone: (name: string) => `${name} ist fertig.`,
  swap: 'Anderes Thema',
  swapped: (name: string) => `${name} hat das Thema getauscht.`,
  youSwapped: 'Du hast das Thema getauscht.',
  oldApp: 'Dieses Thema kennt dein Handy noch nicht. Lade die Seite neu.',

  tasteOf: (name: string) => `So sortiert ${name}`,
  tasteOfYou: 'So hast du sortiert',
  guessOf: (name: string) => `Tipp von ${name}`,
  yourGuess: 'Dein Tipp',
  hit: { exact: 'genau', near: 'knapp', far: '' } satisfies Record<Hit, string>,
  hitSign: { exact: '★', near: '≈', far: '' } satisfies Record<Hit, string>,
  roundPoints: (n: number) => `+${n} ${n === 1 ? 'Punkt' : 'Punkte'}`,
  legend: '★ genau: 2 Punkte · ≈ einen Platz daneben: 1 Punkt',
  next: 'Weiter',
  nextWaiting: (name: string) => `Warten auf ${name} …`,
  otherNext: (name: string) => `${name} möchte weiter.`,

  over: '10 Runden geschafft!',
  endedEarly: 'Dein Gegenüber ist gegangen.',
  total: (points: number, max: number) => `${points} von ${max} Punkten`,
  best: 'Am besten gelesen',
  worst: 'Am weitesten daneben',
  allEqual: 'Alle Runden gleich gut',
  aboutRound: (n: number, name: string | null, points: number, max: number) =>
    `Runde ${n} · ${name === null ? 'dein Geschmack' : `Geschmack von ${name}`} · ${points} von ${max}`,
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
