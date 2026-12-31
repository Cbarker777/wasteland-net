import { useCallback, useEffect, useState } from 'react'
import { POOLS, QUESTIONS_BY_ID, skillInfo } from '../data/pool'
import { EVENT_SCRAP_RIGHT, EVENT_SCRAP_WRONG, EVENT_WIN, EVENT_WIN_SCRAP } from '../game/config'
import { eventFinished, eventStarted, EVENTS_BY_ID } from '../game/events'
import type { EventOutcome } from '../game/save'
import { useGame } from '../store'
import { EventScene } from '../ui/EventScene'
import { Button, Panel } from '../ui/kit'
import { QuestionCard } from '../ui/QuestionCard'
import { keyToChoice } from '../ui/util'

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

export function Event() {
  const event = useGame((s) => s.save.event)
  const scrap = useGame((s) => s.save.scrap)
  const answer = useGame((s) => s.answerEvent)
  const close = useGame((s) => s.closeEvent)
  const go = useGame((s) => s.go)
  const [begun, setBegun] = useState(() => event !== null && eventStarted(event))
  /** The question just answered, kept on screen until Next. */
  const [last, setLast] = useState<{ index: number; choice: number; outcome: EventOutcome } | null>(null)

  const choose = useCallback(
    (choice: number) => {
      const e = useGame.getState().save.event
      if (!e || last || eventFinished(e)) return
      setLast({ index: e.answers.indexOf(null), choice, outcome: answer(choice) })
    },
    [answer, last],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!begun || e.ctrlKey || e.metaKey || e.altKey) return
      if (last && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        setLast(null)
        return
      }
      const c = keyToChoice(e.key)
      if (c !== null) choose(c)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [begun, last, choose])

  if (!event) {
    return (
      <Panel title="Wasteland event">
        <p className="text-sm text-sand-dim">All quiet out there. Events break out while you study.</p>
        <Button className="mt-4" onClick={() => go('study')}>
          Back to scavenging
        </Button>
      </Panel>
    )
  }

  const def = EVENTS_BY_ID[event.kind]
  const leave = (to: 'base' | 'study') => {
    close()
    go(to)
  }

  if (!begun) {
    return (
      <Panel title={`Wasteland event · ${def.name}`} right={`${scrap.toLocaleString()} scrap in hand`}>
        <EventScene fx={def.fx} />
        <p className="mt-4 font-read text-lg leading-relaxed text-sand">{def.intro}</p>
        <ul className="mt-3 grid gap-1 text-sm text-sand-dim">
          <li>
            {event.ids.length} {POOLS[event.pool].name} questions on {skillInfo(event.subelement).label}
          </li>
          <li>
            Right answer: <span className="text-rad">+{EVENT_SCRAP_RIGHT} scrap</span>
          </li>
          <li>
            Wrong answer: <span className="text-rust">−{EVENT_SCRAP_WRONG} scrap</span>
          </li>
          <li>
            Get {EVENT_WIN} right to beat it: <span className="text-rad">+{EVENT_WIN_SCRAP} bonus</span>
          </li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setBegun(true)}>
            Face it
          </Button>
          <Button onClick={() => leave('study')}>Let it pass</Button>
        </div>
        <p className="mt-3 text-xs text-static">Letting it pass costs nothing. Only Scrap you're holding is ever at risk, never your structures.</p>
      </Panel>
    )
  }

  if (!last && eventFinished(event)) {
    const won = event.correct >= EVENT_WIN
    return (
      <Panel title={`${def.name} · aftermath`}>
        <EventScene fx={def.fx} />
        <div className={`mt-4 text-3xl font-bold ${won ? 'text-rad glow-rad' : 'text-rust'}`}>{won ? 'OUTPOST HELD' : 'OUTPOST BATTERED'}</div>
        <p className="mt-2 text-sm text-sand">
          {event.correct}/{event.ids.length} right · <span className={event.net >= 0 ? 'text-rad' : 'text-rust'}>{signed(event.net)} scrap</span> from the event · {scrap.toLocaleString()} in hand
        </p>
        <p className="mt-1 text-xs text-sand-dim">
          {won ? 'The outpost stands, and there is plenty left to pick over.' : 'You will rebuild. Anything you missed is back in your study queue.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => leave('study')}>
            Back to scavenging
          </Button>
          <Button onClick={() => leave('base')}>Return to base</Button>
        </div>
      </Panel>
    )
  }

  const index = last?.index ?? event.answers.indexOf(null)
  const q = QUESTIONS_BY_ID.get(event.ids[index])!
  const o = last?.outcome
  return (
    <Panel title={`${def.name} · ${index + 1} of ${event.ids.length}`} right={<span className={event.net < 0 ? 'text-rust' : 'text-rad'}>{signed(event.net)} scrap</span>}>
      <div className="mb-4 flex gap-1" aria-label={`${event.correct} right so far`}>
        {event.ids.map((id, i) => {
          const a = event.answers[i]
          return <span key={id} className={`h-2 flex-1 rounded-[1px] ${a === null ? 'bg-panel-2 ring-1 ring-line' : a === QUESTIONS_BY_ID.get(id)!.correct ? 'bg-rad' : 'bg-rust'}`} />
        })}
      </div>
      <QuestionCard q={q} selected={last?.choice ?? null} revealed={last !== null} onSelect={choose} />
      {o ? (
        <div className={`mt-5 flex flex-wrap items-center gap-4 rounded-sm border p-4 ${o.correct ? 'border-rad-dim bg-rad-dim/15' : 'border-rust-dim bg-rust-dim/15'}`}>
          <div className="min-w-0 flex-1 basis-56">
            <div className={`font-bold ${o.correct ? 'text-rad glow-rad' : 'text-rust'}`}>{o.correct ? def.hit : def.miss}</div>
            <div className="mt-1 text-sm text-sand">
              {o.correct ? (
                <>
                  +{o.stake} event scrap · +{o.xp} XP · +{o.supplies + o.recoveryBonus + o.solarCharge} supplies · +{o.scrap} scrap
                </>
              ) : (
                <>
                  {o.stake < 0 ? `${signed(o.stake)} scrap` : 'No scrap left to lose'} · Correct answer: <span className="font-bold text-rad">{'ABCD'[q.correct]}</span>
                </>
              )}
              {o.winBonus > 0 && <span className="text-signal"> · +{o.winBonus} for beating it</span>}
            </div>
          </div>
          <Button variant="primary" onClick={() => setLast(null)}>
            {o.finished ? 'See the damage' : 'Next'} ⏎
          </Button>
        </div>
      ) : (
        <p className="label mt-4 !text-static">
          Right +{EVENT_SCRAP_RIGHT} · Wrong −{EVENT_SCRAP_WRONG} · Keys 1–4 or A–D
        </p>
      )}
    </Panel>
  )
}
