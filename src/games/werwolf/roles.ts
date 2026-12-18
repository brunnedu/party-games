export type Role = 'villager' | 'werewolf' | 'seer' | 'witch' | 'hunter'

export const SPECIAL_ROLES = ['seer', 'witch', 'hunter'] as const
export type SpecialRole = (typeof SPECIAL_ROLES)[number]

/** Which special roles are in the game. */
export type Settings = Record<SpecialRole, boolean>

export const ALL_ON: Settings = { seer: true, witch: true, hunter: true }

/** How many of each role for n people. Keep in sync with werwolf_start. */
export function roleSetup(n: number, settings: Settings): Record<Role, number> {
  const werewolf = n <= 6 ? 1 : n <= 10 ? 2 : 3
  const special = SPECIAL_ROLES.filter((role) => settings[role])
  return {
    werewolf,
    seer: settings.seer ? 1 : 0,
    witch: settings.witch ? 1 : 0,
    hunter: settings.hunter ? 1 : 0,
    villager: Math.max(0, n - werewolf - special.length),
  }
}
