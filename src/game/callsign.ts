/**
 * The survivor's call sign: a name for the game only. Suggestions start with
 * Q, a prefix never issued to any station, so they can't be a real person's.
 */
import type { Rng } from './srs'

export const CALL_SIGN_MIN = 3
export const CALL_SIGN_MAX = 10

/** Upper-cased call sign, or null if it isn't letters, digits, and slashes of a sensible length. */
export function parseCallSign(input: string): string | null {
  const s = input.trim().toUpperCase()
  return s.length >= CALL_SIGN_MIN && s.length <= CALL_SIGN_MAX && /^[A-Z0-9]+(\/[A-Z0-9]+)*$/.test(s) ? s : null
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function fictionalCallSign(rng: Rng): string {
  const letter = () => LETTERS[Math.floor(rng() * 26)]
  return `Q${Math.floor(rng() * 10)}${letter()}${letter()}${letter()}`
}
