/**
 * Morse lessons, by the Koch method: start with two letters at full speed, and
 * add one more each time the current set is solid. Not on the exam.
 */
import { shuffle } from './boss'
import { MORSE_CALLS_DIGITS, MORSE_DAILY_SCRAP, MORSE_DOT_MS, MORSE_LETTER_GAP, MORSE_MISS_CAP, MORSE_NEW_SHARE, MORSE_PASS, MORSE_ROUND, MORSE_SCRAP, MORSE_WORDS_MIN } from './config'
import { newKeySettings, type KeySettings } from './keyer'
import type { Rng } from './srs'

export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
}

/** The usual Koch teaching order, minus punctuation. */
export const KOCH_ORDER = 'KMURESNAPTLWIJZFOYVG5Q92H38B47C1D60X'

export const MORSE_WORDS = [
  'RUST', 'MAST', 'TRAP', 'TANK', 'TENT', 'RAMP', 'STEAM', 'TREK', 'PARTS', 'SMART', 'MASK', 'MEAT', 'SEEK', 'NEAR', 'RENT', 'STAMP',
  'LAMP', 'PUMP', 'METAL', 'PLANT', 'SALT', 'WATER', 'WATT', 'SIREN', 'MINE', 'SIGNAL', 'WIRE', 'LINE', 'JUNK', 'FUZE', 'FUEL', 'FILTER',
  'RADIO', 'TOWER', 'OUTPOST', 'SOLAR', 'STORM', 'POWER', 'STATION', 'RELAY', 'VOLT', 'VALVE', 'GEAR', 'GRID', 'HELP', 'SHELTER',
  'BUNKER', 'BATTERY', 'BEACON', 'CLINIC', 'CARGO', 'DUST', 'SAND', 'SUPPLY', 'SCRAP', 'ANTENNA',
]

export type MorseState = {
  /** Every character taught so far, oldest first. */
  taught: string
  /** The newest lesson is solid, so the next one is open. */
  passed: boolean
  /** Recent trouble per character. Up on a miss, down on a copy. */
  misses: Record<string, number>
  /** Signals copied correctly, all time. */
  copied: number
  /** Signals sent correctly on a key, all time. */
  sent: number
  key: KeySettings
  scrapDate: string
  scrapToday: number
}

export type MorseKind = 'letters' | 'words' | 'calls'
export type MorseAnswer = { sent: string; given: string }
/** One try at sending `target`, and how it decoded. */
export type SendTry = { target: string; sent: string }
export const sentRight = (tries: SendTry[]) => tries.filter((t) => t.target === t.sent).length

export const newMorse = (today: string): MorseState => ({ taught: '', passed: true, misses: {}, copied: 0, sent: 0, key: newKeySettings(), scrapDate: today, scrapToday: 0 })

/** Save v5 had levels of several letters each. Only levels that were passed count as taught. */
const OLD_LEVELS = ['ETANIM', 'SODRUK', 'GWLHPF', 'BCJQVXYZ', '0123456789']
export function morseFromLevels(old: { level: number; copied: number; scrapDate: string; scrapToday: number }): MorseState {
  const { level, ...rest } = old
  return { ...newMorse(old.scrapDate), ...rest, taught: OLD_LEVELS.slice(0, level).join('') }
}

/** What the next lesson teaches: two characters to begin with, then one at a time. Empty once all are taught. */
export function nextLesson(m: MorseState): string[] {
  return [...KOCH_ORDER].filter((c) => !m.taught.includes(c)).slice(0, m.taught ? 1 : 2)
}

/** The characters of the latest lesson. */
export const newestLetters = (taught: string): string[] => [...taught].slice(taught.length <= 2 ? 0 : -1)

/** Marks the next lesson's characters as taught. Does nothing until the last ones are solid. */
export function teachNext(m: MorseState): MorseState {
  const add = nextLesson(m)
  return m.passed && add.length ? { ...m, taught: m.taught + add.join(''), passed: false } : m
}

/** How to say a character's sound out loud, such as "dah-di-dah". */
export function rhythm(ch: string): string {
  const code = MORSE[ch]
  return [...code].map((m, i) => (m === '-' ? 'dah' : i === code.length - 1 ? 'dit' : 'di')).join('-')
}

/** Edits needed to turn one pattern into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

/** The characters in `among` that sound most like `ch`, closest first. */
export function soundsLike(ch: string, among: string, count = 2): string[] {
  return [...among]
    .filter((c) => c !== ch)
    .sort((a, b) => distance(MORSE[ch], MORSE[a]) - distance(MORSE[ch], MORSE[b]))
    .slice(0, count)
}

const knownWords = (taught: string) => MORSE_WORDS.filter((w) => [...w].every((c) => taught.includes(c)))

/** Which kinds of practice are open with these characters taught. */
export function practiceOpen(taught: string): Record<MorseKind, boolean> {
  return {
    letters: taught.length > 0,
    words: knownWords(taught).length >= MORSE_WORDS_MIN,
    calls: taught.includes('Q') && [...taught].filter((c) => c <= '9').length >= MORSE_CALLS_DIGITS,
  }
}

/** How many characters into the course each kind of practice opens. */
export const opensAt = (kind: MorseKind): number => [...KOCH_ORDER].findIndex((_, i) => practiceOpen(KOCH_ORDER.slice(0, i + 1))[kind]) + 1

const pick = <T,>(from: readonly T[], rng: Rng): T => from[Math.floor(rng() * from.length)]

/**
 * The signals for one round, using only taught characters. A letters round
 * always holds a share of the newest ones, and leans toward the ones missed lately.
 */
export function morseRound(m: MorseState, kind: MorseKind, rng: Rng, length = MORSE_ROUND): string[] {
  if (kind === 'words') return shuffle(knownWords(m.taught), rng).slice(0, length)
  const all = [...m.taught]
  if (kind === 'calls') {
    // Q is a prefix no real station is issued; see callsign.ts.
    const digits = all.filter((c) => c <= '9')
    const letters = all.filter((c) => c > '9')
    return Array.from({ length }, () => `Q${pick(digits, rng)}${pick(letters, rng)}${pick(letters, rng)}${pick(letters, rng)}`)
  }
  const newest = newestLetters(m.taught)
  const weighted = all.flatMap((c) => Array<string>(1 + (m.misses[c] ?? 0)).fill(c))
  const out = Array.from({ length }, (_, i) => (i < MORSE_NEW_SHARE ? newest[i % newest.length] : pick(weighted, rng)))
  return shuffle(out, rng)
}

/** Folds a finished round into the lesson progress. Scrap is added by the caller. */
export function gradeMorse(m: MorseState, kind: MorseKind, answers: MorseAnswer[]): MorseState {
  const misses = { ...m.misses }
  const bump = (c: string, by: number) => {
    const n = Math.max(0, Math.min(MORSE_MISS_CAP, (misses[c] ?? 0) + by))
    if (n) misses[c] = n
    else delete misses[c]
  }
  let correct = 0
  for (const { sent, given } of answers) {
    if (sent === given) correct++
    // With a different length there's no telling which character was missed.
    if (sent.length === given.length) [...sent].forEach((c, i) => bump(c, c === given[i] ? -1 : 1))
  }
  return { ...m, misses, copied: m.copied + correct, passed: m.passed || (kind === 'letters' && correct >= MORSE_PASS) }
}

export type Mark = { start: number; length: number; at: number }

/**
 * On/off timing in ms: dash = 3 dots, 1 dot between marks, `gap` dots between
 * characters. A space adds 4 dots more. `at` is the character's place in `text`.
 */
export function morseTiming(text: string, dot = MORSE_DOT_MS, gap = 3): Mark[] {
  const marks: Mark[] = []
  let t = 0
  ;[...text].forEach((ch, at) => {
    if (ch === ' ') {
      t += 4 * dot
      return
    }
    for (const m of MORSE[ch] ?? '') {
      const length = m === '-' ? 3 * dot : dot
      marks.push({ start: t, length, at })
      t += length + dot
    }
    t += (gap - 1) * dot
  })
  return marks
}

/** Full-speed characters with longer pauses, so there's time to think but none to count dots. */
export const spacedTiming = (text: string) => morseTiming(text, MORSE_DOT_MS, MORSE_LETTER_GAP)

/** Scrap a finished round pays, within what's left of the daily limit. */
export function morseScrap(m: MorseState, correct: number, today: string): number {
  return Math.min(correct * MORSE_SCRAP, MORSE_DAILY_SCRAP - (m.scrapDate === today ? m.scrapToday : 0))
}
