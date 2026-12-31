/** Daily transmission: one short challenge per calendar day, the same all day and for every pool. */
import { skillInfo, TOPIC_IDS } from '../data/pool'
import { DAILY_ANY_GOAL, DAILY_RUN_GOAL, DAILY_TOPIC_GOAL, DAILY_TOPIC_RUN_GOAL } from './config'

export type DailyState = {
  date: string
  progress: number
  done: boolean
  /** Challenges completed, all time. */
  completed: number
}

export type Challenge = {
  /** Sub-element digit the challenge is about, or null for any topic. */
  topic: string | null
  /** Must the correct answers be in a row? */
  run: boolean
  goal: number
  text: string
}

export const newDaily = (today: string): DailyState => ({ date: today, progress: 0, done: false, completed: 0 })

/** FNV-1a: turns the date into a well-spread number. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0
  return h
}

export function challengeFor(date: string): Challenge {
  const topic = TOPIC_IDS[hash(`topic ${date}`) % TOPIC_IDS.length]
  const label = skillInfo(topic).label
  switch (hash(`kind ${date}`) % 4) {
    case 0:
      return { topic: null, run: false, goal: DAILY_ANY_GOAL, text: `Answer ${DAILY_ANY_GOAL} questions correctly` }
    case 1:
      return { topic: null, run: true, goal: DAILY_RUN_GOAL, text: `Answer ${DAILY_RUN_GOAL} in a row correctly` }
    case 2:
      return { topic, run: true, goal: DAILY_TOPIC_RUN_GOAL, text: `Answer ${DAILY_TOPIC_RUN_GOAL} in a row correctly from ${label}` }
    default:
      return { topic, run: false, goal: DAILY_TOPIC_GOAL, text: `Answer ${DAILY_TOPIC_GOAL} questions correctly from ${label}` }
  }
}

/** Today's state: a new day starts the count over but keeps the all-time total. */
export const dailyFor = (d: DailyState, today: string): DailyState => (d.date === today ? d : { ...newDaily(today), completed: d.completed })

/** Counts one answer. `finished` is true only on the answer that completes the challenge. */
export function advanceDaily(state: DailyState, today: string, topic: string, correct: boolean): { daily: DailyState; finished: boolean } {
  const d = dailyFor(state, today)
  const c = challengeFor(today)
  if (d.done || (c.topic !== null && c.topic !== topic)) return { daily: d, finished: false }
  const progress = correct ? d.progress + 1 : c.run ? 0 : d.progress
  const finished = progress >= c.goal
  return { daily: { ...d, progress, done: finished, completed: d.completed + (finished ? 1 : 0) }, finished }
}
