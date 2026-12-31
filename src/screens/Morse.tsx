import { useCallback, useEffect, useRef, useState } from 'react'
import { MORSE_DAILY_SCRAP, MORSE_PASS, MORSE_ROUND, MORSE_SCRAP } from '../game/config'
import { KOCH_ORDER, morseRound, newestLetters, nextLesson, opensAt, practiceOpen, rhythm, soundsLike, type MorseAnswer, type MorseKind } from '../game/morse'
import { useGame } from '../store'
import { Button, Meter, Panel } from '../ui/kit'
import { playMorse } from '../ui/morseAudio'
import { MorseSend } from './MorseSend'

type Round = { kind: MorseKind; signals: string[]; answers: MorseAnswer[]; showing: boolean; result: { scrap: number; unlocked: boolean } | null }
type View = { at: 'home' } | { at: 'meet'; letters: string[]; index: number } | { at: 'compare'; letters: string[] } | { at: 'round'; round: Round } | { at: 'send' }

const KIND_NAME: Record<MorseKind, string> = { letters: 'Practice', words: 'Words', calls: 'Call signs' }
const ALL = [...KOCH_ORDER].sort((a, b) => Number(a <= '9') - Number(b <= '9') || a.localeCompare(b))
const list = (letters: string[]) => letters.join(' and ')
/** Two sounds back to back, far enough apart to compare. */
const pair = (a: string, b: string) => `${a}  ${b}`

export function Morse() {
  const morse = useGame((s) => s.save.morse)
  const teach = useGame((s) => s.teachMorse)
  const finish = useGame((s) => s.finishMorse)
  const [view, setView] = useState<View>({ at: 'home' })
  /** The character sounding right now. */
  const [lit, setLit] = useState<string | null>(null)
  const [lampOn, setLampOn] = useState(false)
  const [typed, setTyped] = useState('')
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  const play = useCallback((text: string) => {
    stop.current()
    stop.current = playMorse(text, (at) => setLit(at === null ? null : text[at]))
  }, [])

  const home = () => {
    stop.current()
    setView({ at: 'home' })
  }

  const meet = (letters: string[]) => {
    setView({ at: 'meet', letters, index: 0 })
    play(letters[0])
  }

  const afterMeet = (letters: string[], index: number) => {
    if (index + 1 < letters.length) {
      setView({ at: 'meet', letters, index: index + 1 })
      play(letters[index + 1])
      return
    }
    stop.current()
    // A repeat of an earlier lesson has nothing new to teach.
    if (!morse.taught.includes(letters[0])) teach()
    setView({ at: 'compare', letters })
  }

  const start = (kind: MorseKind) => {
    const signals = morseRound(useGame.getState().save.morse, kind, Math.random)
    setTyped('')
    setView({ at: 'round', round: { kind, signals, answers: [], showing: false, result: null } })
    play(signals[0])
  }

  const round = view.at === 'round' ? view.round : null
  const asking = round !== null && !round.showing && !round.result
  const target = round ? round.signals[round.answers.length - (round.showing ? 1 : 0)] : undefined

  const answer = useCallback(
    (given: string) => {
      if (!round || !asking || target === undefined) return
      setView({ at: 'round', round: { ...round, answers: [...round.answers, { sent: target, given }], showing: true } })
      // Misses are the lesson: the right sound first, then the one that was picked.
      if (given === target) stop.current()
      else play(round.kind === 'letters' ? pair(target, given) : target)
    },
    [round, asking, target, play],
  )

  const next = useCallback(() => {
    if (!round?.showing) return
    setTyped('')
    if (round.answers.length < round.signals.length) {
      setView({ at: 'round', round: { ...round, showing: false } })
      play(round.signals[round.answers.length])
      return
    }
    stop.current()
    setView({ at: 'round', round: { ...round, showing: false, result: finish(round.kind, round.answers) } })
  }, [round, finish, play])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!round || round.result || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (e.key === 'Enter' && round.showing) {
        e.preventDefault()
        next()
      } else if (e.key === ' ' && target) {
        e.preventDefault()
        play(target)
      } else if (asking && round.kind === 'letters') {
        const k = e.key.toUpperCase()
        if (k.length === 1 && morse.taught.includes(k)) answer(k)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [round, asking, target, morse.taught, answer, next, play])

  const lamp = <Lamp on={lampOn} setOn={setLampOn} lit={lit !== null} />
  const newest = newestLetters(morse.taught)
  const upNext = nextLesson(morse)

  let body
  if (view.at === 'meet') {
    const ch = view.letters[view.index]
    body = (
      <Panel title={`Meet the ${ch <= '9' ? 'number' : 'letter'}`} right={view.letters.length > 1 ? `${view.index + 1} of ${view.letters.length}` : undefined}>
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className={`text-8xl leading-none font-bold ${lit ? 'text-signal glow' : 'text-sand'}`}>{ch}</div>
          <div className="text-2xl tracking-[0.08em] text-signal">{rhythm(ch)}</div>
          <p className="max-w-md text-sm text-sand-dim">
            Play it a few times and say “{rhythm(ch)}” along with it. Learn it as one little tune. Don't count the beeps.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Button onClick={() => play(ch)}>Play again</Button>
            <Button variant="primary" onClick={() => afterMeet(view.letters, view.index)}>
              Got it
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {lamp}
          <Button onClick={home}>Leave lesson</Button>
        </div>
      </Panel>
    )
  } else if (view.at === 'compare') {
    const ch = view.letters.at(-1)!
    body = (
      <Panel title="Compare the sounds" right={`${morse.taught.length} learned`}>
        <p className="text-sm text-sand-dim">Tap any letter to hear it. Go back and forth until {list(view.letters)} {view.letters.length > 1 ? 'sound' : 'sounds'} different from the rest.</p>
        <Keys chars={[...morse.taught].sort()} lit={lit} fresh={view.letters} onPick={play} />
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {soundsLike(ch, morse.taught).map((c) => (
            <Button key={c} onClick={() => play(pair(ch, c))}>
              Play {ch} then {c}
            </Button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Button variant="primary" onClick={() => start('letters')}>
            Start practice
          </Button>
          <Button onClick={home}>Leave lesson</Button>
        </div>
      </Panel>
    )
  } else if (view.at === 'send') {
    body = <MorseSend onLeave={home} />
  } else if (round && !round.result) {
    const letters = round.kind === 'letters'
    const given = round.showing ? round.answers.at(-1)!.given : null
    const right = given === target
    const copied = round.answers.filter((a) => a.sent === a.given).length
    body = (
      <Panel title={`${KIND_NAME[round.kind]} · ${round.answers.length + (round.showing ? 0 : 1)} of ${round.signals.length}`} right={`${copied} copied`}>
        {given === null ? (
          <>
            <div className="flex justify-center py-3">
              <Button variant="primary" onClick={() => play(target!)}>
                Play again
              </Button>
            </div>
            {letters ? (
              <Keys chars={[...morse.taught].sort()} onPick={answer} />
            ) : (
              <form
                className="mt-3 flex flex-wrap justify-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (typed.trim()) answer(typed.trim().toUpperCase())
                }}
              >
                <input
                  aria-label="What you heard"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value.toUpperCase())}
                  maxLength={10}
                  autoFocus
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="w-44 rounded-sm border border-line bg-dust px-3 py-2 text-center text-lg tracking-[0.2em] text-signal"
                />
                <Button type="submit" disabled={!typed.trim()}>
                  Send
                </Button>
              </form>
            )}
          </>
        ) : (
          <div className={`rounded-sm border p-4 ${right ? 'border-rad-dim bg-rad-dim/15' : 'border-rust-dim bg-rust-dim/15'}`} role="status">
            <div className={`font-bold ${right ? 'text-rad glow-rad' : 'text-rust'}`}>{right ? 'SOLID COPY' : letters ? 'HEAR THE DIFFERENCE' : 'NOT QUITE'}</div>
            {letters && !right ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Sound ch={target!} note="It was" lit={lit === target} onPlay={play} />
                <Sound ch={given} note="You picked" lit={lit === given} onPlay={play} />
              </div>
            ) : (
              <div className="mt-1 text-sm text-sand">
                <span className="text-lg tracking-[0.12em]">{target}</span>
                {letters ? <span className="ml-3 text-signal">{rhythm(target!)}</span> : !right && <span className="ml-3 text-sand-dim">You sent {given}</span>}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" onClick={next}>
                Next ⏎
              </Button>
              {!right && <Button onClick={() => play(letters ? pair(target!, given) : target!)}>{letters ? 'Play both again' : 'Play again'}</Button>}
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {lamp}
          <Button onClick={home}>Quit round</Button>
        </div>
      </Panel>
    )
  } else {
    const open = practiceOpen(morse.taught)
    const trouble = Object.keys(morse.misses).sort((a, b) => morse.misses[b] - morse.misses[a]).slice(0, 5)
    const lessonReady = morse.passed && upNext.length > 0
    body = (
      <>
        {round?.result && <Result round={round} next={upNext} />}
        <Panel title="Morse lessons" right={`${morse.taught.length} of ${KOCH_ORDER.length} learned`}>
          <Meter value={morse.taught.length} max={KOCH_ORDER.length} />
          <p className="mt-3 text-sm text-sand">
            {!morse.taught
              ? 'Learn Morse by ear, starting with two letters. Each lesson plays the sound first and quizzes you after.'
              : lessonReady
                ? `You're ready for ${upNext[0]}.`
                : upNext.length
                  ? `Copy ${MORSE_PASS} of ${MORSE_ROUND} in Practice to open the next letter, ${upNext[0]}.`
                  : 'You know every letter and number. Keep your ear sharp.'}
          </p>
          {trouble.length > 0 && <p className="mt-1 text-xs text-sand-dim">Coming up more often until they stick: {trouble.join(' ')}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {lessonReady && (
              <Button variant="primary" onClick={() => meet(upNext)}>
                Meet {list(upNext)}
              </Button>
            )}
            {open.letters && (
              <>
                <Button variant={lessonReady ? 'ghost' : 'primary'} onClick={() => start('letters')}>
                  Practice
                </Button>
                <Button onClick={() => meet(newest)}>Review {list(newest)}</Button>
                <Button onClick={() => setView({ at: 'compare', letters: newest })}>Compare</Button>
              </>
            )}
            {open.words && <Button onClick={() => start('words')}>Words</Button>}
            {open.calls && <Button onClick={() => start('calls')}>Call signs</Button>}
            <Button
              onClick={() => {
                stop.current()
                setView({ at: 'send' })
              }}
            >
              Send with a key
            </Button>
          </div>
          <p className="mt-4 text-xs text-static">
            {!open.words ? `Whole words open at about ${opensAt('words')} learned, call signs at about ${opensAt('calls')}. ` : !open.calls ? `Call signs open at about ${opensAt('calls')} learned. ` : ''}
            Each copy pays {MORSE_SCRAP} scrap, up to {MORSE_DAILY_SCRAP} a day. Misses never cost anything, and Morse isn't on the exam.
          </p>
        </Panel>
      </>
    )
  }

  return (
    <div className="grid gap-4">
      {body}
      <details className="panel rounded-sm p-4">
        <summary className="label cursor-pointer !text-signal">Sound chart</summary>
        <p className="mt-3 text-sm text-sand-dim">Tap any letter or number to hear it. Bright ones are the ones you've learned.</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {/* Never light up during a question: it would give away the answer. */}
          {ALL.map((c) => (
            <button
              key={c}
              onClick={() => play(c)}
              className={`rounded-sm border px-1 py-2 text-center hover:border-signal ${lit === c && !asking ? 'border-signal bg-signal/20' : 'border-line'} ${morse.taught.includes(c) ? 'text-signal' : 'text-sand-dim'}`}
            >
              <span className="block text-xl font-bold">{c}</span>
              <span className="block text-[11px] leading-tight">{rhythm(c)}</span>
            </button>
          ))}
        </div>
      </details>
    </div>
  )
}

function Result({ round, next }: { round: Round; next: string[] }) {
  const correct = round.answers.filter((a) => a.sent === a.given).length
  const { scrap, unlocked } = round.result!
  const missed = [...new Set(round.answers.filter((a) => a.sent !== a.given).map((a) => a.sent))]
  return (
    <Panel title={`${KIND_NAME[round.kind]} · round over`}>
      <div className={`text-3xl font-bold ${correct >= MORSE_PASS ? 'text-rad glow-rad' : 'text-signal'}`}>
        {correct}/{round.signals.length} copied
      </div>
      <p className="mt-2 text-sm text-sand">
        {scrap > 0 ? `+${scrap} scrap` : correct > 0 ? "Today's Morse scrap is all earned. Keep going for the practice." : 'Nothing copied that time.'}
        {unlocked && <span className="text-signal"> · Next letter open: {next[0]}</span>}
      </p>
      {missed.length > 0 && <p className="mt-1 text-xs text-sand-dim">Missed: {missed.join(', ')}</p>}
    </Panel>
  )
}

function Keys({ chars, lit = null, fresh = [], onPick }: { chars: string[]; lit?: string | null; fresh?: string[]; onPick: (c: string) => void }) {
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-2">
      {chars.map((c) => (
        <button
          key={c}
          onClick={() => onPick(c)}
          className={`h-12 w-12 rounded-sm border text-lg hover:border-signal hover:text-signal ${lit === c ? 'border-signal bg-signal/20 text-signal' : fresh.includes(c) ? 'border-signal-dim text-signal' : 'border-line text-sand'}`}
        >
          {c}
        </button>
      ))}
    </div>
  )
}

function Sound({ ch, note, lit, onPlay }: { ch: string; note: string; lit: boolean; onPlay: (c: string) => void }) {
  return (
    <button onClick={() => onPlay(ch)} className={`rounded-sm border p-3 text-center ${lit ? 'border-signal bg-signal/20' : 'border-line bg-dust/60'}`}>
      <span className="label block">{note}</span>
      <span className="block text-3xl font-bold text-sand">{ch}</span>
      <span className="block text-xs text-signal">{rhythm(ch)}</span>
    </button>
  )
}

function Lamp({ on, setOn, lit }: { on: boolean; setOn: (on: boolean) => void; lit: boolean }) {
  return (
    <label className="flex min-w-0 flex-1 basis-56 items-center gap-2 text-xs text-sand-dim">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="accent-signal" />
      Signal lamp: flash a light along with the tone
      {on && <span className={`h-7 w-7 shrink-0 rounded-full border-2 border-signal-dim ${lit ? 'bg-signal shadow-[0_0_30px_#ffb347]' : 'bg-dust'}`} aria-hidden />}
    </label>
  )
}
