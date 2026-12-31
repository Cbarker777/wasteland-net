/**
 * Wasteland events: a short, risky round of questions on one topic. Right
 * answers win Scrap, wrong ones cost it. This is the only place in the game
 * where a wrong answer takes anything, and it only ever takes Scrap in hand.
 */
import type { PoolId, SubelementId } from '../data/pool'
import { EVENT_CHANCE, EVENT_LENGTH, EVENT_MAX_PER_DAY, EVENT_MIN_ANSWERS } from './config'
import type { Cards, Rng } from './srs'

export type EventDef = {
  id: string
  /** Sub-element digit the questions come from. */
  topic: string
  name: string
  intro: string
  hit: string
  miss: string
  /** Which sky effect the scene shows. */
  fx: 'flare' | 'dust' | 'flash' | 'static'
}

export const EVENTS: EventDef[] = [
  { id: 'inspector', topic: '1', name: 'The Inspector Drone', intro: 'An old enforcement drone circles the outpost, still quoting the rule book. Answer it properly.', hit: 'The drone logs you as compliant and drops a parts crate.', miss: 'Violation recorded. It confiscates some Scrap.', fx: 'static' },
  { id: 'distress', topic: '2', name: 'Distress Net', intro: 'Three settlements call for help at once. Run a clean net and get them through.', hit: 'Message relayed. They send Scrap in thanks.', miss: 'The net tangles, and parts go to the wrong camp.', fx: 'static' },
  { id: 'flare', topic: '3', name: 'Solar Flare', intro: 'The sun throws a tantrum and the bands go wild. Read the sky or lose your gear.', hit: 'You ride the opening and trade for Scrap.', miss: 'A surge gets through and fries some parts.', fx: 'flare' },
  { id: 'swarm', topic: '4', name: 'Noise Swarm', intro: 'Something out there is flooding your receivers. Track it down before it burns out the bench.', hit: 'Noise source found and stripped for parts.', miss: 'The racket shakes another component loose.', fx: 'static' },
  { id: 'surge', topic: '5', name: 'Generator Surge', intro: 'The main generator is running away. Do the math fast.', hit: 'Load balanced. You salvage the spare parts.', miss: 'Pop. There goes some copper.', fx: 'flash' },
  { id: 'rustrot', topic: '6', name: 'Rust Rot', intro: 'Corrosion is eating the parts shed. Sort the good components from the bad.', hit: 'Good eye. That part is worth keeping.', miss: 'Wrong bin. It crumbles in your hand.', fx: 'dust' },
  { id: 'meltdown', topic: '7', name: 'Rig Meltdown', intro: 'The transmitter is smoking. Trace the circuit and save what you can.', hit: 'Stage saved, with parts to spare.', miss: 'Another stage goes up in smoke.', fx: 'flash' },
  { id: 'jammers', topic: '8', name: 'Raider Jammers', intro: 'Raiders are jamming your signal. Pick a better mode and punch through.', hit: 'You cut through and they drop their loot.', miss: 'Jammed. They slip in and grab some Scrap.', fx: 'static' },
  { id: 'duststorm', topic: '9', name: 'Dust Storm', intro: 'A wall of dust rolls in, and your antennas are standing in its way.', hit: 'That antenna holds, and the wind brings you Scrap.', miss: 'A guy line snaps. Scrap blows away.', fx: 'dust' },
  { id: 'lightning', topic: '0', name: 'Lightning Front', intro: 'Dry lightning is walking toward the tower. Get everything grounded.', hit: 'Safely grounded. You recover some fused metal.', miss: 'A strike finds the gap you left.', fx: 'flash' },
]

export const EVENTS_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]))

export type ActiveEvent = {
  kind: string
  date: string
  pool: PoolId
  subelement: SubelementId
  ids: string[]
  answers: (number | null)[]
  /** Correct answers so far. */
  correct: number
  /** Event Scrap won minus lost so far. */
  net: number
}

export type EventLog = { date: string; today: number; faced: number; won: number }

export const newEventLog = (today: string): EventLog => ({ date: today, today: 0, faced: 0, won: 0 })

/** Whether an event breaks out after a study answer. */
export function eventStrikes(log: EventLog, today: string, answersToday: number, rng: Rng): boolean {
  const already = log.date === today ? log.today : 0
  return already < EVENT_MAX_PER_DAY && answersToday >= EVENT_MIN_ANSWERS * (already + 1) && rng() < EVENT_CHANCE
}

/** Questions already met come first, so what's at stake is mostly things the player has studied. */
export function eventQuestions(ids: readonly string[], cards: Cards, rng: Rng, length = EVENT_LENGTH): string[] {
  const shuffled = ids.map((id) => ({ id, unseen: cards[id] ? 0 : 1, r: rng() })).sort((a, b) => a.unseen - b.unseen || a.r - b.r)
  return shuffled.slice(0, length).map((x) => x.id)
}

export const eventStarted = (e: ActiveEvent) => e.answers.some((a) => a !== null)
export const eventFinished = (e: ActiveEvent) => e.answers.every((a) => a !== null)
