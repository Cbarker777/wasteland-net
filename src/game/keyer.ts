/**
 * Turns presses on a Morse key into tones and characters. Every input carries
 * its own time in ms, so this never looks at a clock and is easy to test.
 */
import { KEY_DEFAULT_WPM, KEY_MAX_WPM, KEY_MIN_WPM, KEY_WORD_GAP } from './config'
import { MORSE } from './morse'

export type Paddle = 'dit' | 'dah'
/** `A` and `B` are the two kinds of iambic keying. */
export type KeyMode = 'straight' | 'A' | 'B'
export type KeySettings = { mode: KeyMode; wpm: number; swap: boolean }

export const newKeySettings = (): KeySettings => ({ mode: 'A', wpm: KEY_DEFAULT_WPM, swap: false })

export const clampWpm = (wpm: number) => Math.min(KEY_MAX_WPM, Math.max(KEY_MIN_WPM, Math.round(wpm)))

/** One dot in ms: the standard word PARIS is 50 dots long. */
export const dotMs = (wpm: number) => 1200 / wpm

/** Which paddle a keyboard event's `code` stands for. The USB adapter sends the two Ctrl keys. */
export function paddleFor(code: string, swap: boolean): Paddle | null {
  if (code !== 'ControlLeft' && code !== 'ControlRight') return null
  return (code === 'ControlLeft') !== swap ? 'dit' : 'dah'
}

/** Shown for a pattern that isn't a letter or number. */
export const UNKNOWN = '*'
const BY_CODE: Record<string, string> = Object.fromEntries(Object.entries(MORSE).map(([ch, code]) => [code, ch]))
export const decodeMorse = (code: string) => BY_CODE[code] ?? UNKNOWN

export type Keyer = {
  held: Record<Paddle, boolean>
  /** Presses waiting for their turn, so a quick tap is never lost. */
  latch: Record<Paddle, boolean>
  /** The iambic element sounding now, or in the gap just after it. */
  element: { paddle: Paddle; end: number } | null
  /** When a straight key went down. */
  downAt: number | null
  /** Dots and dashes of the unfinished character. */
  code: string
  /** When the last element ended. */
  end: number
  /** A character was sent and no word gap has followed it yet. */
  inWord: boolean
}

export type KeyerInput = { type: 'down' | 'up'; paddle: Paddle; at: number } | { type: 'tick'; at: number }
export type KeyerOptions = {
  mode: KeyMode
  wpm: number
  /** Dots of silence that end a character. */
  charGap: number
}
export type KeyerEvent =
  /** `length` is null while a straight key is down; `off` ends it. */
  | { type: 'tone'; start: number; length: number | null }
  | { type: 'off' }
  | { type: 'char'; char: string; code: string }
  | { type: 'space' }

export const newKeyer = (): Keyer => ({
  held: { dit: false, dah: false },
  latch: { dit: false, dah: false },
  element: null,
  downAt: null,
  code: '',
  end: 0,
  inWord: false,
})

const other = (p: Paddle): Paddle => (p === 'dit' ? 'dah' : 'dit')

/** When the keyer next needs a tick, or null if it's waiting on the player. */
export function nextTick(k: Keyer, o: KeyerOptions): number | null {
  const dot = dotMs(o.wpm)
  if (k.element) return k.element.end + dot
  if (k.downAt !== null) return null
  if (k.code) return k.end + o.charGap * dot
  return k.inWord ? k.end + KEY_WORD_GAP * dot : null
}

export function stepKeyer(before: Keyer, input: KeyerInput, o: KeyerOptions): { keyer: Keyer; events: KeyerEvent[] } {
  const k: Keyer = { ...before, held: { ...before.held }, latch: { ...before.latch } }
  const events: KeyerEvent[] = []
  const dot = dotMs(o.wpm)

  const sound = (paddle: Paddle, start: number) => {
    const length = paddle === 'dit' ? dot : 3 * dot
    k.latch[paddle] = false
    // Mode B remembers a squeeze, so letting go adds one last opposite element. Mode A doesn't.
    if (o.mode === 'B' && k.held[other(paddle)]) k.latch[other(paddle)] = true
    k.element = { paddle, end: start + length }
    k.code += paddle === 'dit' ? '.' : '-'
    k.end = start + length
    events.push({ type: 'tone', start, length })
  }

  // Everything that came due before this input happens first.
  for (let due = nextTick(k, o); due !== null && due <= input.at; due = nextTick(k, o)) {
    if (k.element) {
      const last = k.element.paddle
      const next = [other(last), last].find((p) => k.held[p] || k.latch[p])
      k.element = null
      // Keep exact rhythm across a slightly late timer, but never rush to catch up after a long stall.
      if (next) sound(next, input.at - due > dot ? input.at : due)
    } else if (k.code) {
      events.push({ type: 'char', char: decodeMorse(k.code), code: k.code })
      k.code = ''
      k.inWord = true
    } else {
      events.push({ type: 'space' })
      k.inWord = false
    }
  }

  if (input.type === 'tick' || k.held[input.paddle] === (input.type === 'down')) return { keyer: k, events }
  k.held[input.paddle] = input.type === 'down'

  if (o.mode === 'straight') {
    if (input.type === 'down') {
      if (k.downAt === null) {
        k.downAt = input.at
        events.push({ type: 'tone', start: input.at, length: null })
      }
    } else if (k.downAt !== null && !k.held.dit && !k.held.dah) {
      // Halfway between a dot (1) and a dash (3).
      k.code += input.at - k.downAt < 2 * dot ? '.' : '-'
      k.end = input.at
      k.downAt = null
      events.push({ type: 'off' })
    }
  } else if (input.type === 'down') {
    if (k.element) k.latch[input.paddle] = true
    else sound(input.paddle, input.at)
  }
  return { keyer: k, events }
}
