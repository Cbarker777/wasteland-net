import { describe, expect, it } from 'vitest'
import { KEY_CHAR_GAP, KEY_LONE_CHAR_GAP, KEY_MAX_WPM, KEY_MIN_WPM, MORSE_DAILY_SCRAP } from './config'
import { decodeMorse, dotMs, newKeyer, newKeySettings, nextTick, paddleFor, stepKeyer, UNKNOWN, type KeyerEvent, type KeyerInput, type KeyerOptions, type KeyMode, type Paddle } from './keyer'
import { MORSE, morseTiming } from './morse'
import { finishMorse, finishSending, newSave, parseSave, setKey } from './save'

const today = '2026-12-31'
// 12 WPM makes a dot 100 ms.
const opts = (mode: KeyMode, more: Partial<KeyerOptions> = {}): KeyerOptions => ({ mode, wpm: 12, charGap: KEY_CHAR_GAP, ...more })
const dn = (paddle: Paddle, at: number): KeyerInput => ({ type: 'down', paddle, at })
const up = (paddle: Paddle, at: number): KeyerInput => ({ type: 'up', paddle, at })

/** Plays inputs through the keyer, ticking exactly when it asks to be (plus `late` ms). */
function run(inputs: KeyerInput[], o: KeyerOptions, late = 0) {
  let keyer = newKeyer()
  const events: KeyerEvent[] = []
  const step = (i: KeyerInput) => {
    const r = stepKeyer(keyer, i, o)
    keyer = r.keyer
    events.push(...r.events)
  }
  const until = (at: number) => {
    for (let n = 0, t = nextTick(keyer, o); t !== null && t + late < at && n < 1000; n++, t = nextTick(keyer, o)) step({ type: 'tick', at: t + late })
  }
  for (const i of inputs) {
    until(i.at)
    step(i)
  }
  until(60_000)
  return { events, keyer, text: events.map((e) => (e.type === 'char' ? e.char : e.type === 'space' ? ' ' : '')).join('') }
}

describe('key input', () => {
  it('maps the adapter to paddles, and swaps them', () => {
    expect([paddleFor('ControlLeft', false), paddleFor('ControlRight', false)]).toEqual(['dit', 'dah'])
    expect([paddleFor('ControlLeft', true), paddleFor('ControlRight', true)]).toEqual(['dah', 'dit'])
    expect(paddleFor('KeyA', false)).toBeNull()
    expect(paddleFor('ShiftLeft', true)).toBeNull()
  })
  it('decodes every character, and marks anything else', () => {
    for (const [ch, code] of Object.entries(MORSE)) expect(decodeMorse(code)).toBe(ch)
    expect(decodeMorse('.-.-.-.-')).toBe(UNKNOWN)
    expect(dotMs(20)).toBe(60)
  })
})

describe('straight key', () => {
  const send = (text: string, paddle: Paddle = 'dit') => morseTiming(text, 100).flatMap((m) => [dn(paddle, 1000 + m.start), up(paddle, 1000 + m.start + m.length)])
  it('decodes well-timed sending on either contact', () => {
    expect(run(send('KM5'), opts('straight')).text).toBe('KM5 ')
    expect(run(send('RUST A', 'dah'), opts('straight')).text).toBe('RUST A ')
  })
  it('sounds for exactly as long as the key is down', () => {
    expect(run([dn('dit', 0), up('dit', 137)], opts('straight')).events.slice(0, 2)).toEqual([{ type: 'tone', start: 0, length: null }, { type: 'off' }])
  })
  it('never ends a character while the key is down', () => {
    expect(run([dn('dit', 0), up('dit', 5000)], opts('straight')).text).toBe('T ')
  })
  it('gives a slow hand more time when only one character is wanted', () => {
    const slowA = [dn('dit', 0), up('dit', 100), dn('dit', 400), up('dit', 700)]
    expect(run(slowA, opts('straight')).text).toBe('ET ')
    expect(run(slowA, opts('straight', { charGap: KEY_LONE_CHAR_GAP })).text).toBe('A ')
  })
})

describe('iambic keyer', () => {
  it('repeats a held paddle in perfect rhythm, even on late timers', () => {
    for (const late of [0, 30]) {
      const { events, text } = run([dn('dit', 0), up('dit', 450)], opts('A'), late)
      expect(events.filter((e) => e.type === 'tone')).toEqual([0, 200, 400].map((start) => ({ type: 'tone', start, length: 100 })))
      expect(text).toBe('S ')
    }
  })
  it('alternates while squeezed, starting with the first paddle pressed', () => {
    // Released during the second dit.
    expect(run([dn('dit', 0), dn('dah', 20), up('dit', 650), up('dah', 650)], opts('A')).text).toBe('R ')
    expect(run([dn('dah', 0), dn('dit', 20), up('dit', 650), up('dah', 650)], opts('A')).text).toBe('K ')
  })
  it('adds one opposite element after a squeeze in mode B only', () => {
    // Squeeze let go during the dah of "di-dah".
    const squeeze = [dn('dit', 0), dn('dah', 20), up('dit', 300), up('dah', 300)]
    expect(run(squeeze, opts('A')).text).toBe('A ')
    expect(run(squeeze, opts('B')).text).toBe('R ')
  })
  it('sends the same without a squeeze in both modes', () => {
    const n = [dn('dah', 0), up('dah', 100), dn('dit', 320), up('dit', 380)]
    for (const mode of ['A', 'B'] as const) expect(run(n, opts(mode)).text).toBe('N ')
  })
  it('remembers a quick tap made during another element', () => {
    expect(run([dn('dah', 0), up('dah', 50), dn('dit', 100), up('dit', 130)], opts('A')).text).toBe('N ')
  })
  it('does not rush to catch up after a stall', () => {
    let { keyer } = stepKeyer(newKeyer(), dn('dit', 0), opts('A'))
    const r = stepKeyer(keyer, { type: 'tick', at: 5000 }, opts('A'))
    keyer = r.keyer
    expect(r.events).toEqual([{ type: 'tone', start: 5000, length: 100 }])
  })
})

describe('sending rounds', () => {
  const tries = (n: number, right: number) => Array.from({ length: n }, (_, i) => ({ target: 'K', sent: i < right ? 'K' : 'M' }))
  it('scores what decoded right and leaves lessons and exam progress alone', () => {
    const before = newSave(today)
    const r = finishSending(before, tries(10, 7), today)
    expect(r.scrap).toBe(7)
    expect(r.save).toEqual({ ...before, scrap: 7, morse: { ...before.morse, sent: 7, scrapToday: 7 } })
  })
  it('shares one daily Scrap limit with listening', () => {
    const listened = finishMorse(newSave(today), 'letters', Array(10).fill({ sent: 'K', given: 'K' }), today)
    expect(listened.scrap + finishSending(listened.save, tries(10, 10), today).scrap).toBe(MORSE_DAILY_SCRAP)
  })
  it('keeps speed settings in range', () => {
    const save = setKey(newSave(today), { wpm: 99, swap: true })
    expect(save.morse.key).toEqual({ mode: 'A', wpm: KEY_MAX_WPM, swap: true })
    expect(setKey(save, { wpm: 1, mode: 'B' }).morse.key).toEqual({ mode: 'B', wpm: KEY_MIN_WPM, swap: true })
  })
  it('upgrades a version 6 save', () => {
    const now = { ...newSave(today), scrap: 12 }
    const { sent, key, ...old } = { ...now.morse, taught: 'KMU', passed: false, misses: { U: 2 }, copied: 30 }
    void [sent, key]
    expect(parseSave(JSON.stringify({ ...now, version: 6, morse: old }))).toEqual({ ...now, morse: { ...old, sent: 0, key: newKeySettings() } })
  })
})
