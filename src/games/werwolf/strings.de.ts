// All "Werwolf" text, in standard German with Swiss spelling ("ss", no sharp s).
import type { Cause } from './api'
import type { Role, SpecialRole } from './roles'

export const s = {
  name: 'Werwolf',
  description: 'Das Dorf schläft, die Wölfe jagen. Wer sind die Werwölfe unter euch?',
  playersLabel: '5–12 Personen',

  roles: {
    villager: 'Dorfbewohner',
    werewolf: 'Werwolf',
    seer: 'Seher',
    witch: 'Hexe',
    hunter: 'Jäger',
  } satisfies Record<Role, string>,
  rolesPlural: {
    villager: 'Dorfbewohner',
    werewolf: 'Werwölfe',
    seer: 'Seher',
    witch: 'Hexe',
    hunter: 'Jäger',
  } satisfies Record<Role, string>,
  roleHelp: {
    villager: 'Du hast keine besondere Kraft. Finde mit den anderen die Werwölfe.',
    werewolf: 'Du frisst nachts mit den anderen Werwölfen ein Opfer. Tagsüber tust du harmlos.',
    seer: 'Jede Nacht erfährst du von einer Person, ob sie ein Werwolf ist.',
    witch: 'Du hast einen Heiltrank und einen Gifttrank, jeden nur einmal.',
    hunter: 'Wenn du stirbst, nimmst du eine Person mit.',
  } satisfies Record<Role, string>,
  team: { village: 'Dorf', wolves: 'Werwölfe' },

  // Settings
  setupTitle: 'Rollen',
  setupHelp: {
    seer: 'Erfährt jede Nacht, ob jemand ein Werwolf ist.',
    witch: 'Ein Heiltrank und ein Gifttrank, je einmal.',
    hunter: 'Nimmt beim Tod jemanden mit.',
  } satisfies Record<SpecialRole, string>,
  setupHost: 'Werwölfe und Dorfbewohner gibt es immer; die Zahl der Werwölfe hängt von der Gruppe ab.',
  setupGuest: 'Der Host wählt die Rollen.',
  setupFor: (n: number) => `Bei ${n} Personen`,
  setupNeedPlayers: 'Ab 5 Personen kann es losgehen.',
  setupCount: (n: number, role: Role) => `${n} ${n === 1 ? s.roles[role] : s.rolesPlural[role]}`,

  // Role reveal
  holdToReveal: 'Gedrückt halten, um deine Rolle zu sehen',
  holdWarning: 'Schau nur selbst hin.',
  youAre: 'Du bist',
  otherWolves: 'Die anderen Werwölfe',
  noOtherWolves: 'Du bist der einzige Werwolf.',
  seenRole: 'Ich kenne meine Rolle',
  waitingForRoles: (done: number, total: number) => `${done} von ${total} kennen ihre Rolle.`,
  nightRules:
    'In der Nacht schliessen alle die Augen. Nach 5 Sekunden öffnen die Werwölfe ihre. Danach sagen Töne, wer dran ist: Ein Ton: Werwölfe zu, Seher auf. Zwei Töne: Seher zu, Hexe auf. Der lange Klang: alle Augen auf.',

  // Night (dark screen)
  nightIdle: 'Augen zu. Warte auf den nächsten Ton.',
  nightDead: 'Du bist ausgeschieden. Bleib still, bis es hell wird.',
  wolvesTitle: 'Werwölfe, wählt euer Opfer',
  wolvesHelp: 'Einigt euch lautlos auf eine Person. Sobald alle dieselbe gewählt haben, geht die Nacht weiter.',
  wolfWants: 'will',
  wolvesWaiting: 'Warte auf die anderen Werwölfe …',
  wolvesDisagree: 'Ihr seid euch noch nicht einig.',
  seerTitle: 'Seher, wen willst du prüfen?',
  seerIs: (name: string) => `${name} ist ein Werwolf.`,
  seerIsNot: (name: string) => `${name} ist kein Werwolf.`,
  closeEyes: 'Augen schliessen',
  witchTitle: 'Hexe, deine Tränke',
  witchVictim: (name: string) => `Die Werwölfe haben ${name} gewählt.`,
  witchNoVictim: 'Du siehst kein Opfer.',
  witchHeal: (name: string) => `${name} retten`,
  witchHealUsed: 'Der Heiltrank ist aufgebraucht.',
  witchPoison: 'Jemanden vergiften',
  witchPoisonUsed: 'Der Gifttrank ist aufgebraucht.',
  witchPoisonNobody: 'Niemanden',

  // Day
  dayTitle: (day: number) => `Tag ${day}`,
  nobodyDied: 'In dieser Nacht ist niemand gestorben.',
  died: (name: string, role: string, cause: Cause) =>
    `${name} ${CAUSES[cause]}. ${name} war: ${role}.`,
  discuss: 'Diskutiert: Wer verhält sich verdächtig?',
  toVote: 'Zur Abstimmung',
  youAreOut: 'Du bist ausgeschieden. Du siehst alle Rollen, aber verrate nichts.',

  // Vote
  voteTitle: 'Wer soll das Dorf verlassen?',
  runoffTitle: 'Stichwahl: Wer von diesen soll gehen?',
  voteSecret: 'Geheim, bis alle gewählt haben.',
  voted: (done: number, total: number) => `${done} von ${total} haben gewählt.`,
  yourVote: (name: string) => `Deine Stimme: ${name}`,
  voteResult: 'Das Ergebnis',
  votesFor: (name: string, n: number) => `${name}: ${n} ${n === 1 ? 'Stimme' : 'Stimmen'}`,
  votedFor: (voter: string, target: string) => `${voter} → ${target}`,
  eliminated: (name: string, role: string) => `${name} verlässt das Dorf und war: ${role}.`,
  runoff: 'Gleichstand! Es gibt eine Stichwahl zwischen den Gleichauf-Liegenden.',
  nobodyLeaves: 'Wieder Gleichstand. Niemand verlässt das Dorf.',
  next: 'Weiter',

  // Hunter
  hunterTitle: 'Der Jäger schiesst',
  hunterYou: 'Du bist gestorben. Wen nimmst du mit?',
  hunterWaiting: (name: string) => `${name} wählt, wen der Jäger mitnimmt …`,

  // End
  over: 'Das Spiel ist aus',
  villageWins: 'Das Dorf gewinnt: Alle Werwölfe sind weg!',
  wolvesWin: 'Die Werwölfe gewinnen: Sie sind jetzt so viele wie ihr.',
  endedEarly: 'Eine Person hat das Spiel verlassen.',
  allRoles: 'Alle Rollen',
  again: 'Nochmal spielen',
  toLobby: 'Zurück zur Lobby',
  waitingForRematch: 'Der Host kann eine neue Runde starten.',

  village: 'Im Dorf',
  alive: 'lebt',
  dead: 'tot',
  someone: 'Jemand',
  hostTools: 'Host-Optionen',
  abort: 'Spiel abbrechen',
  confirmAbort: {
    title: 'Spiel abbrechen?',
    text: 'Ihr kehrt zur Lobby zurück.',
    confirmLabel: 'Spiel abbrechen',
  },
}

const CAUSES: Record<Cause, string> = {
  wolves: 'wurde von den Werwölfen gefressen',
  poison: 'wurde vergiftet',
  vote: 'wurde verbannt',
  hunter: 'wurde vom Jäger erschossen',
}
