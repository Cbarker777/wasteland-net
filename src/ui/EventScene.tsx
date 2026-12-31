import type { EventDef } from '../game/events'
import { useGame } from '../store'
import { OutpostScene } from './OutpostScene'

/** The outpost with an event rolling over it. The effect is decoration only (.event-sky in index.css). */
export function EventScene({ fx }: { fx: EventDef['fx'] }) {
  const outpost = useGame((s) => s.save.outpost)
  const powered = useGame((s) => s.save.supplies.amount > 0)
  return (
    <div className="relative overflow-hidden rounded-sm ring-1 ring-rust-dim">
      <OutpostScene outpost={outpost} powered={powered} />
      <div className={`event-sky event-${fx}`} aria-hidden />
    </div>
  )
}
