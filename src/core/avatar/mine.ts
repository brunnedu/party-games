// This phone's own avatar.
import { load, save } from '../storage'
import { encodeAvatar, parseAvatar, randomAvatar } from './avatar'

/** A random one is made up on the first visit. */
export function myAvatar(): string {
  const stored = load('avatar')
  if (parseAvatar(stored)) return stored
  const made = encodeAvatar(randomAvatar())
  save('avatar', made)
  return made
}
