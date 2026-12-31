import { useEffect, useRef, useState } from 'react'
import { newKeyer, nextTick, paddleFor, stepKeyer, type KeyerInput, type KeySettings, type Paddle } from '../game/keyer'
import { createSidetone } from './morseAudio'

type Options = {
  settings: KeySettings
  charGap: number
  /** While false, presses make no sound and go to `onPress` instead. */
  live: boolean
  onChar: (char: string) => void
  onSpace?: () => void
  onPress?: () => void
}

const NONE: Record<Paddle, boolean> = { dit: false, dah: false }

/**
 * Listens to the Morse key while mounted, plays the sidetone, and reports
 * decoded characters. All the timing rules are in game/keyer.ts.
 */
export function useKeyer(options: Options): { held: Record<Paddle, boolean>; code: string } {
  const [shown, setShown] = useState({ held: NONE, code: '' })
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })

  const { live, charGap } = options
  const { mode, wpm, swap } = options.settings

  // Any change here starts over with nothing pressed.
  useEffect(() => {
    const tone = createSidetone()
    const o = { mode, wpm, charGap }
    let keyer = newKeyer()
    let timer = 0

    const run = (input: KeyerInput) => {
      const r = stepKeyer(keyer, input, o)
      keyer = r.keyer
      clearTimeout(timer)
      const due = nextTick(keyer, o)
      if (due !== null) timer = window.setTimeout(() => run({ type: 'tick', at: Math.max(due, performance.now()) }), Math.max(0, due - performance.now()))
      setShown({ held: keyer.held, code: keyer.code })
      for (const e of r.events) {
        if (e.type === 'tone') tone.on(e.length === null ? null : e.start + e.length - performance.now())
        else if (e.type === 'off') tone.off()
        else if (e.type === 'char') latest.current.onChar(e.char)
        else latest.current.onSpace?.()
      }
    }

    const releaseAll = () => {
      clearTimeout(timer)
      tone.off()
      // Drops the half-sent character too, so losing focus never counts as a miss.
      keyer = newKeyer()
      setShown({ held: NONE, code: '' })
    }

    const onKey = (e: KeyboardEvent) => {
      const paddle = paddleFor(e.code, swap)
      if (!paddle) return
      e.preventDefault()
      if (e.repeat) return
      if (live) run({ type: e.type === 'keydown' ? 'down' : 'up', paddle, at: e.timeStamp })
      else if (e.type === 'keydown') latest.current.onPress?.()
    }
    const onHide = () => {
      if (document.hidden) releaseAll()
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    window.addEventListener('blur', releaseAll)
    window.addEventListener('pagehide', releaseAll)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      window.removeEventListener('blur', releaseAll)
      window.removeEventListener('pagehide', releaseAll)
      document.removeEventListener('visibilitychange', onHide)
      releaseAll()
      tone.close()
    }
  }, [mode, wpm, swap, charGap, live])

  return shown
}
