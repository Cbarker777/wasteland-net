import { displayId, POOLS } from '../data/pool'
import { READY_WEAK_SHOWN } from '../game/config'
import { predictExam, type Readiness } from '../game/readiness'
import { today, useGame } from '../store'
import { Meter, Panel } from './kit'

const VERDICT: Record<Readiness['verdict'], { text: string; cls: string; tone: 'rad' | 'signal' | 'rust' }> = {
  pass: { text: 'Likely pass', cls: 'text-rad', tone: 'rad' },
  close: { text: 'Too close to call', cls: 'text-signal', tone: 'signal' },
  fail: { text: 'Not ready yet', cls: 'text-rust', tone: 'rust' },
}

export function ReadinessPanel() {
  const poolId = useGame((s) => s.save.pool)
  const cards = useGame((s) => s.save.cards)
  const pool = POOLS[poolId]
  const r = predictExam(pool, cards, today())
  const title = `Exam readiness · ${pool.name}`

  if (!r) {
    return (
      <Panel title={title}>
        <p className="text-sm text-sand-dim">No field data yet. Answer some {pool.name} questions to get a predicted exam score.</p>
      </Panel>
    )
  }

  const v = VERDICT[r.verdict]
  return (
    <Panel title={title} right={`Pass mark ${pool.passMark}`}>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
        <div className="md:col-span-2">
          <div className="label">Predicted score today</div>
          <div className={`mt-1 text-4xl font-bold ${v.cls}`}>
            {r.score}
            <span className="text-xl text-sand-dim">/{pool.examLength}</span>
          </div>
          <div className={`mt-1 text-sm ${v.cls}`}>{v.text}</div>
          <Meter value={r.score} max={pool.examLength} tone={v.tone} className="mt-3" />
          <p className="mt-2 text-xs text-sand-dim">
            Likely range {r.low}–{r.high}
          </p>
          <p className="mt-2 text-xs text-static">
            An estimate from your answers so far: {r.seen} of {r.total} questions seen. Unseen questions start as guesses and follow how often you get new ones right. Overdue reviews fade.
          </p>
        </div>

        <div className="md:col-span-3">
          <div className="label mb-2">Weakest question groups</div>
          {r.weak.length === 0 ? (
            <p className="text-sm text-rad">Every question group is at or above the pass rate.</p>
          ) : (
            <>
              <ul className="grid grid-cols-1 gap-3">
                {r.weak.slice(0, READY_WEAK_SHOWN).map((g) => (
                  <li key={g.id}>
                    <div className="flex items-baseline gap-3 text-xs">
                      <span className="text-signal">{displayId(g.id)}</span>
                      <span className="min-w-0 flex-1 text-sand">{g.title}</span>
                      <span className="shrink-0 text-sand-dim">
                        {Math.round(g.chance * 100)}% · {g.seen}/{g.total} seen
                      </span>
                    </div>
                    <Meter value={Math.round(g.chance * 100)} max={100} tone="rust" className="mt-1" />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-static">
                {r.weak.length} of {r.groups.length} groups are below the pass rate. The exam asks one question from each group; the percentage is your estimated chance on it.
              </p>
            </>
          )}
        </div>
      </div>
    </Panel>
  )
}
