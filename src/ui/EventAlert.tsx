import { eventFinished, eventStarted, EVENTS_BY_ID } from '../game/events'
import { useGame } from '../store'
import { Button } from './kit'

/** Banner for an event waiting to be faced. */
export function EventAlert({ className = '' }: { className?: string }) {
  const event = useGame((s) => s.save.event)
  const go = useGame((s) => s.go)
  if (!event || eventFinished(event)) return null
  const def = EVENTS_BY_ID[event.kind]
  return (
    <section className={`flex flex-wrap items-center gap-3 rounded-sm border border-rust bg-rust-dim/25 p-4 ${className}`} aria-label="Wasteland event">
      <div className="min-w-0 flex-1 basis-56">
        <div className="label !text-rust">Wasteland event</div>
        <div className="text-lg font-bold text-rust">{def.name.toUpperCase()}</div>
        <p className="mt-1 text-sm text-sand-dim">{def.intro}</p>
      </div>
      <Button variant="primary" onClick={() => go('event')}>
        {eventStarted(event) ? 'Get back to it' : 'Respond'}
      </Button>
    </section>
  )
}
