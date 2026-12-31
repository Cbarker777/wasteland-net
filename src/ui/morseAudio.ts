import { MORSE_TONE_HZ } from '../game/config'
import { spacedTiming } from '../game/morse'

let ctx: AudioContext | null = null

/**
 * Plays `text` as Morse. Must first be called from a tap or key press, or
 * phones keep audio blocked. `onMark` follows the tone: the place in `text` of the
 * character sounding, or null for silence.
 * Returns a function that stops it.
 */
export function playMorse(text: string, onMark: (at: number | null) => void): () => void {
  // Lets the tone through on an iPhone with the silent switch on, where supported.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'

  ctx ??= new AudioContext()
  void ctx.resume()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = MORSE_TONE_HZ
  gain.gain.value = 0
  osc.connect(gain).connect(ctx.destination)

  const marks = spacedTiming(text)
  const t0 = ctx.currentTime + 0.1
  const timers: number[] = []
  for (const { start, length, at } of marks) {
    const on = t0 + start / 1000
    const off = on + length / 1000
    // Short ramps keep the edges from clicking.
    gain.gain.setValueAtTime(0, on)
    gain.gain.linearRampToValueAtTime(0.35, on + 0.005)
    gain.gain.setValueAtTime(0.35, off - 0.005)
    gain.gain.linearRampToValueAtTime(0, off)
    timers.push(window.setTimeout(() => onMark(at), 100 + start), window.setTimeout(() => onMark(null), 100 + start + length))
  }
  osc.start()
  const last = marks.at(-1)
  osc.stop(t0 + (last ? last.start + last.length : 0) / 1000 + 0.05)
  osc.onended = () => gain.disconnect()

  return () => {
    timers.forEach(clearTimeout)
    onMark(null)
    try {
      osc.stop()
    } catch {
      // Already finished.
    }
  }
}
