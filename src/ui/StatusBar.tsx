import { POOLS } from '../data/pool'
import { DAILY_GOAL, SUPPLIES_LOW } from '../game/config'
import { eventFinished } from '../game/events'
import { rankFor } from '../game/progression'
import { countDays } from '../game/text'
import { currentStreak } from '../game/streak'
import { perks } from '../game/outpost'
import { dailyDecay } from '../game/supplies'
import { today, useGame, type Screen } from '../store'
import { Meter } from './kit'

const NAV: { id: Screen; label: string }[] = [
  { id: 'base', label: 'Base' },
  { id: 'outpost', label: 'Outpost' },
  { id: 'study', label: 'Scavenge' },
  { id: 'boss', label: 'Boss Battle' },
  { id: 'skills', label: 'Skills' },
  { id: 'badges', label: 'Badges' },
  { id: 'morse', label: 'Morse' },
  { id: 'log', label: 'Radio Log' },
]

/** Only shown while there's an event. */
const EVENT_NAV: { id: Screen; label: string } = { id: 'event', label: 'Event' }

export function StatusBar() {
  const save = useGame((s) => s.save)
  const screen = useGame((s) => s.screen)
  const go = useGame((s) => s.go)
  const r = rankFor(save.xp)
  const t = today()
  const streak = currentStreak(save.days, t)
  const todayCount = save.days[t] ?? 0
  const supplies = save.supplies.amount
  const low = supplies > 0 && supplies < SUPPLIES_LOW

  return (
    <header className="border-b border-line bg-panel/80 backdrop-blur">
      <div className="mx-auto max-w-5xl px-4 pt-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button onClick={() => go('base')} className="flex items-center gap-2 text-left" aria-label="Wasteland Net home">
            <Antenna />
            <span>
              <span className="block text-lg font-bold tracking-[0.2em] text-signal glow">WASTELAND NET</span>
              {save.callSign && <span className="block text-xs tracking-[0.2em] text-sand-dim">DE {save.callSign}</span>}
            </span>
            <span className="rounded-sm px-1.5 py-0.5 text-[10px] tracking-[0.14em] text-signal uppercase ring-1 ring-signal-dim">{POOLS[save.pool].name}</span>
          </button>

          <div className="grid w-full grid-cols-[auto_1fr_1fr_1fr] gap-3 sm:ml-auto sm:grid-cols-4 sm:w-auto sm:max-w-2xl sm:flex-1 sm:gap-4">
            <div>
              <div className="label truncate">
                <span className="hidden sm:inline">Rank · </span>
                {save.xp.toLocaleString()} XP
              </div>
              <div className="text-xs leading-5 whitespace-nowrap text-signal sm:text-sm">{r.rank.name}</div>
              <Meter value={r.intoRank} max={r.rankSpan ?? 1} className="mt-1" />
            </div>
            <div>
              <div className="label truncate">
                Supplies<span className="hidden sm:inline"> · −{dailyDecay(supplies, perks(save.outpost).decayMultiplier)}/day</span>
              </div>
              <div className={`truncate text-xs leading-5 sm:text-sm ${supplies === 0 ? 'text-rust flicker' : low ? 'text-rust' : 'text-rad'}`}>
                {supplies === 0 ? 'LOW POWER' : supplies.toLocaleString()}
              </div>
              <Meter value={supplies} max={Math.max(200, supplies)} tone={supplies === 0 || low ? 'rust' : 'rad'} className="mt-1" />
            </div>
            <div>
              <div className="label">Scrap</div>
              <div className="truncate text-xs leading-5 text-sand sm:text-sm">{save.scrap.toLocaleString()}</div>
              <button onClick={() => go('outpost')} className="mt-1 block text-left text-[10px] tracking-wider text-signal-dim uppercase hover:text-signal">
                Build ›
              </button>
            </div>
            <div>
              <div className="label">Streak</div>
              <div className="text-xs leading-5 whitespace-nowrap text-sky sm:text-sm">
                {countDays(streak)}
              </div>
              <Meter value={Math.min(todayCount, DAILY_GOAL)} max={DAILY_GOAL} tone="sky" className="mt-1" />
            </div>
          </div>
        </div>

        <nav className="-mb-px mt-3 flex gap-1 overflow-x-auto" aria-label="Screens">
          {(save.event ? [...NAV.slice(0, 1), EVENT_NAV, ...NAV.slice(1)] : NAV).map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              aria-current={screen === n.id ? 'page' : undefined}
              className={`shrink-0 border-b-2 px-3 py-2 text-xs tracking-[0.12em] uppercase transition-colors ${
                screen === n.id ? 'border-signal text-signal' : 'border-transparent text-sand-dim hover:text-sand'
              }`}
            >
              {n.label}
              {((n.id === 'event' && save.event && !eventFinished(save.event)) || (n.id === 'boss' && save.activeBoss)) && <span className="ml-1 text-rust">●</span>}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}

function Antenna() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-signal" aria-hidden>
      <path d="M12 10v12M8 22h8M12 10l-4 12M12 10l4 12" />
      <circle cx="12" cy="8" r="1.6" fill="currentColor" />
      <path d="M7.8 4.5a6 6 0 0 0 0 7M16.2 4.5a6 6 0 0 1 0 7M5 2a10 10 0 0 0 0 12M19 2a10 10 0 0 1 0 12" />
    </svg>
  )
}
