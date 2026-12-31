import { subelementFor } from '../data/pool'
import { DAILY_SCRAP } from '../game/config'
import { challengeFor, dailyFor } from '../game/daily'
import { today, useGame } from '../store'
import { Button, Meter, Panel } from './kit'

export function DailyPanel({ className }: { className?: string }) {
  const state = useGame((s) => s.save.daily)
  const pool = useGame((s) => s.save.pool)
  const go = useGame((s) => s.go)
  const t = today()
  const c = challengeFor(t)
  const d = dailyFor(state, t)

  return (
    <Panel title="Daily transmission" right={d.done ? 'Complete' : `+${DAILY_SCRAP} scrap`} className={className}>
      <p className="text-sm text-sand">{c.text}.</p>
      <Meter value={Math.min(d.progress, c.goal)} max={c.goal} tone={d.done ? 'rad' : 'signal'} className="mt-3" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1 text-xs text-sand-dim">
          {d.done ? 'Message received. A new one comes in tomorrow.' : `${d.progress}/${c.goal}${c.run ? ' in a row' : ''}`}
          {d.completed > 0 && ` · ${d.completed} completed`}
        </span>
        {!d.done && <Button onClick={() => go('study', c.topic ? subelementFor(pool, c.topic) : 'all')}>Tune in</Button>}
      </div>
    </Panel>
  )
}
