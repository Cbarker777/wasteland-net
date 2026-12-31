import { useCallback, useEffect, useRef, useState } from 'react'
import { MORSE_DAILY_SCRAP, MORSE_PASS, MORSE_ROUND, MORSE_SCRAP } from '../game/config'
import { CALL_SIGN_LEVEL, lettersAt, MORSE, MORSE_LEVELS, morseRound } from '../game/morse'
import { useGame } from '../store'
import { Button, Panel } from '../ui/kit'
import { playMorse } from '../ui/morseAudio'

type Round = { level: number; signals: string[]; index: number; correct: number; given: string | null; result: { scrap: number; unlocked: boolean } | null }

export function Morse() {
  const morse = useGame((s) => s.save.morse)
  const finish = useGame((s) => s.finishMorse)
  const [round, setRound] = useState<Round | null>(null)
  const [lampOn, setLampOn] = useState(false)
  const [lit, setLit] = useState(false)
  const [typed, setTyped] = useState('')
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  const play = useCallback((text: string) => {
    stop.current()
    stop.current = playMorse(text, setLit)
  }, [])

  const start = (level: number) => {
    const signals = morseRound(level, Math.random)
    setRound({ level, signals, index: 0, correct: 0, given: null, result: null })
    setTyped('')
    play(signals[0])
  }

  const answer = useCallback(
    (given: string) => {
      if (!round || round.given !== null || round.result) return
      stop.current()
      setRound({ ...round, given, correct: round.correct + (given === round.signals[round.index] ? 1 : 0) })
    },
    [round],
  )

  const next = useCallback(() => {
    if (!round || round.given === null) return
    setTyped('')
    if (round.index + 1 >= round.signals.length) {
      setRound({ ...round, given: null, result: finish(round.level, round.correct) })
      return
    }
    setRound({ ...round, index: round.index + 1, given: null })
    play(round.signals[round.index + 1])
  }, [round, finish, play])

  const wholeCall = round?.level === CALL_SIGN_LEVEL
  const target = round?.signals[round.index] ?? ''

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!round || round.result || e.ctrlKey || e.metaKey || e.altKey) return
      if (round.given !== null) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          next()
        }
        return
      }
      if (e.target instanceof HTMLInputElement) return
      if (e.key === ' ') {
        e.preventDefault()
        play(target)
        return
      }
      const k = e.key.toUpperCase()
      if (!wholeCall && k.length === 1 && lettersAt(round.level).includes(k)) answer(k)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [round, wholeCall, target, answer, next, play])

  if (!round || round.result) {
    return (
      <div className="grid gap-4">
        {round?.result && (
          <Panel title={`${MORSE_LEVELS[round.level].name} · round over`}>
            <div className={`text-3xl font-bold ${round.correct >= MORSE_PASS ? 'text-rad glow-rad' : 'text-signal'}`}>
              {round.correct}/{round.signals.length} copied
            </div>
            <p className="mt-2 text-sm text-sand">
              {round.result.scrap > 0 ? `+${round.result.scrap} scrap` : round.correct > 0 ? "Today's Morse scrap is all earned. Keep going for the practice." : 'Nothing copied that time.'}
              {round.result.unlocked && <span className="text-signal"> · New level: {MORSE_LEVELS[round.level + 1].name}</span>}
            </p>
            <Button variant="primary" className="mt-4" onClick={() => start(round.result!.unlocked ? round.level + 1 : round.level)}>
              {round.result.unlocked ? 'Try the new level' : 'Go again'}
            </Button>
          </Panel>
        )}
        <Panel title="Morse practice" right={`${morse.copied.toLocaleString()} copied`}>
          <p className="text-sm text-sand-dim">
            Listen to each signal and pick what was sent. Copy {MORSE_PASS} of {MORSE_ROUND} to unlock the next level. Each one pays {MORSE_SCRAP} scrap, up to {MORSE_DAILY_SCRAP} a day. Morse
            isn't on the exam, and misses never cost anything.
          </p>
          <Lamp on={lampOn} setOn={setLampOn} />
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {MORSE_LEVELS.map((l, i) => {
              const locked = i > morse.level
              return (
                <li key={l.name} className={`flex items-center gap-3 rounded-sm bg-dust/60 p-3 ring-1 ring-line ${locked ? 'opacity-50' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-signal">
                      {i + 1}. {l.name}
                    </div>
                    <div className="text-xs break-words text-sand-dim">{i === CALL_SIGN_LEVEL ? 'Whole call signs, typed out' : `${i ? '+ ' : ''}${[...l.adds].join(' ')}`}</div>
                  </div>
                  <Button disabled={locked} onClick={() => start(i)}>
                    {locked ? 'Locked' : 'Listen'}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    )
  }

  const right = round.given === target
  return (
    <Panel title={`${MORSE_LEVELS[round.level].name} · ${round.index + 1} of ${round.signals.length}`} right={`${round.correct} copied`}>
      <div className="flex flex-col items-center gap-4 py-2">
        <div className={`h-16 w-16 rounded-full border-2 border-signal-dim ${lampOn && lit ? 'bg-signal shadow-[0_0_30px_#ffb347]' : 'bg-dust'} ${lampOn ? '' : 'opacity-30'}`} aria-hidden />
        <Button variant="primary" onClick={() => play(target)}>
          Play again
        </Button>
      </div>

      {round.given === null ? (
        wholeCall ? (
          <form
            className="mt-3 flex flex-wrap justify-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (typed.trim()) answer(typed.trim().toUpperCase())
            }}
          >
            <input
              aria-label="Call sign you heard"
              value={typed}
              onChange={(e) => setTyped(e.target.value.toUpperCase())}
              maxLength={8}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="w-40 rounded-sm border border-line bg-dust px-3 py-2 text-center text-lg tracking-[0.2em] text-signal"
            />
            <Button type="submit" disabled={!typed.trim()}>
              Send
            </Button>
          </form>
        ) : (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {[...lettersAt(round.level)].sort().map((c) => (
              <button key={c} onClick={() => answer(c)} className="h-11 w-11 rounded-sm border border-line text-lg text-sand hover:border-signal hover:text-signal">
                {c}
              </button>
            ))}
          </div>
        )
      ) : (
        <div className={`mt-3 flex flex-wrap items-center gap-4 rounded-sm border p-4 ${right ? 'border-rad-dim bg-rad-dim/15' : 'border-rust-dim bg-rust-dim/15'}`}>
          <div className="min-w-0 flex-1">
            <div className={`font-bold ${right ? 'text-rad glow-rad' : 'text-rust'}`}>{right ? 'SOLID COPY' : `YOU HEARD ${round.given}`}</div>
            <div className="mt-1 text-sm text-sand">
              {target}
              {!wholeCall && <span className="ml-3 tracking-[0.3em] text-signal">{MORSE[target].replaceAll('.', '·').replaceAll('-', '–')}</span>}
            </div>
          </div>
          <Button variant="primary" onClick={next}>
            Next ⏎
          </Button>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Lamp on={lampOn} setOn={setLampOn} />
        <Button
          onClick={() => {
            stop.current()
            setRound(null)
          }}
        >
          Quit round
        </Button>
      </div>
    </Panel>
  )
}

function Lamp({ on, setOn }: { on: boolean; setOn: (on: boolean) => void }) {
  return (
    <label className="mt-3 flex items-center gap-2 text-xs text-sand-dim">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="accent-signal" />
      Signal lamp: flash a light along with the tone
    </label>
  )
}
