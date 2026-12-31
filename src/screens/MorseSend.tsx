import { useCallback, useEffect, useRef, useState } from 'react'
import { KEY_CHAR_GAP, KEY_LONE_CHAR_GAP, KEY_MAX_WPM, KEY_MIN_WPM, MORSE_DAILY_SCRAP, MORSE_PASS } from '../game/config'
import { UNKNOWN, type KeyMode, type Paddle } from '../game/keyer'
import { morseRound, practiceOpen, rhythm, sentRight, type MorseKind, type SendTry } from '../game/morse'
import { useGame } from '../store'
import { Button, Panel } from '../ui/kit'
import { playMorse } from '../ui/morseAudio'
import { useKeyer } from '../ui/useKeyer'

const KINDS: { kind: MorseKind; label: string }[] = [
  { kind: 'letters', label: 'Letters' },
  { kind: 'words', label: 'Words' },
  { kind: 'calls', label: 'Call signs' },
]
const MODES: { mode: KeyMode; label: string }[] = [
  { mode: 'straight', label: 'Straight key' },
  { mode: 'A', label: 'Iambic A' },
  { mode: 'B', label: 'Iambic B' },
]
const MODE_NOTE: Record<KeyMode, string> = {
  straight: 'You time every dit and dah yourself. Speed sets how long a dah has to be.',
  A: 'Hold a paddle to repeat it, squeeze both to alternate. It stops with the element you let go on.',
  B: 'Like A, but letting go of a squeeze adds one more opposite element.',
}
/** Keeps a stray extra tap from skipping past what went wrong. */
const READ_MS = 700

export function MorseSend({ onLeave }: { onLeave: () => void }) {
  const [kind, setKind] = useState<MorseKind | null>(null)
  return kind ? <SendRound key={kind} kind={kind} onDone={() => setKind(null)} /> : <Warmup onStart={setKind} onLeave={onLeave} />
}

function Warmup({ onStart, onLeave }: { onStart: (kind: MorseKind) => void; onLeave: () => void }) {
  const morse = useGame((s) => s.save.morse)
  const [text, setText] = useState('')
  const { held, code } = useKeyer({
    settings: morse.key,
    charGap: KEY_CHAR_GAP,
    live: true,
    onChar: (c) => setText((t) => (t + c).slice(-60)),
    onSpace: () => setText((t) => `${t} `),
  })
  const open = practiceOpen(morse.taught)
  return (
    <>
      <Panel title="Send with a key" right={`${morse.sent.toLocaleString()} sent`}>
        <p className="text-sm text-sand-dim">Send anything to warm up. This works with a key adapter that acts as the two Ctrl keys, or with the Ctrl keys themselves.</p>
        <Paddles held={held} />
        <div className="mt-3 min-h-20 rounded-sm bg-dust p-3 ring-1 ring-line" aria-live="polite">
          <div className="text-2xl tracking-[0.12em] break-words whitespace-pre-wrap text-signal">{text || <span className="text-static">…</span>}</div>
          <Elements code={code} />
        </div>
        <p className="mt-2 text-xs text-static">
          {UNKNOWN} means the pattern isn't a letter or number.{' '}
          {text && (
            <button className="underline hover:text-signal" onClick={() => setText('')}>
              Clear
            </button>
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          {KINDS.filter((k) => open[k.kind]).map((k) => (
            <Button key={k.kind} variant={k.kind === 'letters' ? 'primary' : 'ghost'} onClick={() => onStart(k.kind)}>
              Scored: {k.label}
            </Button>
          ))}
          <Button onClick={onLeave}>Back to lessons</Button>
        </div>
        <p className="mt-3 text-xs text-static">
          {open.letters
            ? `Scored rounds use what you've learned so far. They share the ${MORSE_DAILY_SCRAP} scrap a day with listening, and mistakes never cost anything.`
            : 'Take the first lesson to open scored rounds.'}
        </p>
      </Panel>
      <KeySetup />
    </>
  )
}

function KeySetup() {
  const key = useGame((s) => s.save.morse.key)
  const setKey = useGame((s) => s.setKey)
  return (
    <Panel title="Key settings">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Key type">
        {MODES.map((m) => (
          <button
            key={m.mode}
            role="radio"
            aria-checked={key.mode === m.mode}
            onClick={() => setKey({ mode: m.mode })}
            className={`rounded-sm border px-3 py-2 text-sm ${key.mode === m.mode ? 'border-signal bg-signal/15 text-signal' : 'border-line text-sand-dim hover:text-sand'}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-sand-dim">{MODE_NOTE[key.mode]}</p>
      <label className="mt-4 flex items-center gap-3 text-sm text-sand">
        <span className="w-20 shrink-0">{key.wpm} WPM</span>
        <input
          type="range"
          aria-label="Speed in words per minute"
          min={KEY_MIN_WPM}
          max={KEY_MAX_WPM}
          value={key.wpm}
          onChange={(e) => setKey({ wpm: Number(e.target.value) })}
          className="min-w-0 flex-1 accent-signal"
        />
      </label>
      <label className="mt-4 flex items-center gap-2 text-sm text-sand">
        <input type="checkbox" checked={key.swap} onChange={(e) => setKey({ swap: e.target.checked })} className="accent-signal" />
        Swap paddles
      </label>
      <p className="mt-1 text-xs text-static">
        Left Ctrl is {key.swap ? 'dah' : 'dit'}, right Ctrl is {key.swap ? 'dit' : 'dah'}.
      </p>
    </Panel>
  )
}

function SendRound({ kind, onDone }: { kind: MorseKind; onDone: () => void }) {
  const key = useGame((s) => s.save.morse.key)
  const finish = useGame((s) => s.finishSending)
  const [signals, setSignals] = useState(() => morseRound(useGame.getState().save.morse, kind, Math.random))
  const [tries, setTries] = useState<SendTry[]>([])
  const [got, setGot] = useState('')
  /** Stopped on a miss until the player moves on. */
  const [missed, setMissed] = useState<SendTry | null>(null)
  const [result, setResult] = useState<{ scrap: number } | null>(null)
  const missedAt = useRef(0)
  const stop = useRef<() => void>(() => {})
  useEffect(() => () => stop.current(), [])

  const target = signals[tries.length]
  const last = tries.at(-1)

  const play = (text: string) => {
    stop.current()
    stop.current = playMorse(text, () => {})
  }

  const onChar = (c: string) => {
    if (!target || missed || result) return
    const sent = got + c
    if (sent.length < target.length) {
      setGot(sent)
      return
    }
    setGot('')
    const t = { target, sent }
    const all = [...tries, t]
    setTries(all)
    if (sent !== target) {
      setMissed(t)
      missedAt.current = performance.now()
      play(target)
    } else if (all.length === signals.length) setResult(finish(kind, all))
  }

  const next = useCallback(() => {
    if (!missed || performance.now() - missedAt.current < READ_MS) return
    stop.current()
    setMissed(null)
    if (tries.length === signals.length) setResult(finish(kind, tries))
  }, [missed, tries, signals, finish, kind])

  const { held, code } = useKeyer({
    settings: key,
    charGap: kind === 'letters' ? KEY_LONE_CHAR_GAP : KEY_CHAR_GAP,
    live: !missed && !result,
    onChar,
    onPress: next,
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next])

  const label = KINDS.find((k) => k.kind === kind)!.label
  const right = sentRight(tries)

  if (result) {
    const misses = [...new Set(tries.filter((t) => t.target !== t.sent).map((t) => t.target))]
    return (
      <Panel title={`Sending ${label.toLowerCase()} · round over`}>
        <div className={`text-3xl font-bold ${right >= MORSE_PASS ? 'text-rad glow-rad' : 'text-signal'}`}>
          {right}/{tries.length} sent clean
        </div>
        <p className="mt-2 text-sm text-sand">
          {result.scrap > 0 ? `+${result.scrap} scrap` : right > 0 ? "Today's Morse scrap is all earned. Keep going for the practice." : 'Nothing readable that time. Try a slower speed.'}
        </p>
        {misses.length > 0 && <p className="mt-1 text-xs text-sand-dim">Missed: {misses.join(', ')}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setSignals(morseRound(useGame.getState().save.morse, kind, Math.random))
              setTries([])
              setResult(null)
            }}
          >
            Go again
          </Button>
          <Button onClick={onDone}>Done</Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel title={`Sending ${label.toLowerCase()} · ${tries.length + (missed ? 0 : 1)} of ${signals.length}`} right={`${right} clean`}>
      <div className="flex flex-col items-center gap-2 py-2 text-center">
        <span className="label">{missed ? 'It was' : 'Send this'}</span>
        <div className="text-6xl leading-none font-bold tracking-[0.08em] text-sand">{missed ? missed.target : target}</div>
        <div className="min-h-8 text-2xl tracking-[0.12em] text-signal">{got}</div>
        <Elements code={code} />
      </div>
      {missed ? (
        <div className="rounded-sm border border-rust-dim bg-rust-dim/15 p-4" role="status">
          <div className="font-bold text-rust">YOU SENT {missed.sent}</div>
          <div className="mt-1 text-sm text-sand">
            {missed.sent === UNKNOWN ? "That pattern isn't a letter or number. " : ''}
            {[...missed.target].map((c, i) => (
              <span key={i} className="mr-3 inline-block">
                {c} <span className="text-signal">{rhythm(c)}</span>
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={next}>
              Next ⏎
            </Button>
            <Button onClick={() => play(missed.target)}>Hear it again</Button>
            <span className="text-xs text-sand-dim">or tap your key to go on</span>
          </div>
        </div>
      ) : (
        <>
          <Paddles held={held} />
          <p className="mt-3 min-h-5 text-center text-sm text-rad" role="status">
            {last && last.target === last.sent ? `Solid copy: ${last.sent}` : ''}
          </p>
        </>
      )}
      <div className="mt-4 flex justify-end">
        <Button onClick={onDone}>Quit round</Button>
      </div>
    </Panel>
  )
}

function Paddles({ held }: { held: Record<Paddle, boolean> }) {
  return (
    <div className="mt-3 flex justify-center gap-2" aria-hidden>
      {(['dit', 'dah'] as const).map((p) => (
        <span key={p} className={`w-20 rounded-sm border py-1 text-center text-sm ${held[p] ? 'border-signal bg-signal text-dust' : 'border-line text-sand-dim'}`}>
          {p}
        </span>
      ))}
    </div>
  )
}

/** The dits and dahs of the character being sent. */
function Elements({ code }: { code: string }) {
  return (
    <div className="flex h-4 items-center gap-1" aria-hidden>
      {[...code].map((m, i) => (
        <span key={i} className={`h-2 rounded-full bg-sand ${m === '-' ? 'w-6' : 'w-2'}`} />
      ))}
    </div>
  )
}
