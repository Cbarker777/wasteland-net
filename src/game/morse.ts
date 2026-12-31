/** Morse practice: hear a signal, pick what was sent. Not on the exam, just good company. */
import { fictionalCallSign } from './callsign'
import { MORSE_DAILY_SCRAP, MORSE_DOT_MS, MORSE_ROUND, MORSE_SCRAP } from './config'
import type { Rng } from './srs'

export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
}

export type MorseLevel = { name: string; adds: string }

/** Each level adds characters to the ones before it. The last is whole call signs. */
export const MORSE_LEVELS: MorseLevel[] = [
  { name: 'First sparks', adds: 'ETANIM' },
  { name: 'Short hop', adds: 'SODRUK' },
  { name: 'Long haul', adds: 'GWLHPF' },
  { name: 'Full alphabet', adds: 'BCJQVXYZ' },
  { name: 'Numbers station', adds: '0123456789' },
  { name: 'Call signs', adds: '' },
]
export const CALL_SIGN_LEVEL = MORSE_LEVELS.length - 1

export type MorseState = {
  /** Highest unlocked level index. */
  level: number
  /** Signals copied correctly, all time. */
  copied: number
  scrapDate: string
  scrapToday: number
}

export const newMorse = (today: string): MorseState => ({ level: 0, copied: 0, scrapDate: today, scrapToday: 0 })

export const lettersAt = (level: number) => MORSE_LEVELS.slice(0, level + 1).map((l) => l.adds).join('')

/** The signals for one round. About half are the level's new characters, and none repeats back to back. */
export function morseRound(level: number, rng: Rng, length = MORSE_ROUND): string[] {
  if (level >= CALL_SIGN_LEVEL) return Array.from({ length }, () => fictionalCallSign(rng))
  const all = lettersAt(level)
  const out: string[] = []
  while (out.length < length) {
    const from = [...(out.length % 2 ? all : MORSE_LEVELS[level].adds)].filter((c) => c !== out.at(-1))
    out.push(from[Math.floor(rng() * from.length)])
  }
  return out
}

/** On/off timing in ms: dash = 3 dots, 1 dot between marks, 3 between characters. */
export function morseTiming(text: string, dot = MORSE_DOT_MS): { start: number; length: number }[] {
  const marks: { start: number; length: number }[] = []
  let t = 0
  for (const ch of text) {
    for (const m of MORSE[ch] ?? '') {
      const length = m === '-' ? 3 * dot : dot
      marks.push({ start: t, length })
      t += length + dot
    }
    t += 2 * dot
  }
  return marks
}

/** Scrap a finished round pays, within what's left of the daily limit. */
export function morseScrap(m: MorseState, correct: number, today: string): number {
  return Math.min(correct * MORSE_SCRAP, MORSE_DAILY_SCRAP - (m.scrapDate === today ? m.scrapToday : 0))
}
