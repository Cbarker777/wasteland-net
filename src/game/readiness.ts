/**
 * Exam readiness: predicts the score the player would get on a real exam today.
 *
 * Each question gets an estimated chance of being answered correctly from its
 * spaced-repetition card. The exam draws one random question from each group,
 * so a group's chance is the average over its questions, and the whole exam is
 * a sum of independent hits. That gives an exact score distribution, not just
 * an average. The per-card chances themselves are estimates (see config.ts).
 */
import type { Pool, SubelementId } from '../data/pool'
import {
  READY_FORGET_HALF_LIFE_DAYS,
  READY_GUESS,
  READY_LEARNING,
  READY_GROUP_PRIOR,
  READY_LONG,
  READY_MEDIUM,
  READY_POOL_PRIOR,
  READY_RANGE_TAIL,
} from './config'
import { daysBetween } from './dates'
import type { Card, Cards } from './srs'

export type GroupReadiness = {
  id: string
  title: string
  subelement: SubelementId
  /** 0..1 chance of getting this group's exam question right. */
  chance: number
  seen: number
  total: number
}

export type Readiness = {
  /** Expected score, rounded to whole questions. */
  score: number
  /** Likely range: about 8 in 10 exams would land inside it. */
  low: number
  high: number
  verdict: 'pass' | 'close' | 'fail'
  seen: number
  total: number
  groups: GroupReadiness[]
  /** Groups below the exam's pass rate, weakest first. */
  weak: GroupReadiness[]
}

/**
 * Chance on a question never seen here: starts at `fallback` and moves toward
 * the share of these seen questions that were never missed, as more are seen.
 */
export function unseenChance(seenCards: readonly Card[], fallback: number, prior: number): number {
  const neverMissed = seenCards.filter((c) => c.correct === c.seen).length
  return Math.max(READY_GUESS, (neverMissed + fallback * prior) / (seenCards.length + prior))
}

export function cardChance(card: Card, today: string): number {
  if (card.stage === 'learning') return READY_LEARNING[Math.min(card.streak, READY_LEARNING.length - 1)]
  const fresh = card.stage === 'long' ? READY_LONG : READY_MEDIUM[Math.min(card.reviews, READY_MEDIUM.length - 1)]
  // Past its review date, a question fades toward a guess.
  const overdue = Math.max(0, daysBetween(card.dueDate, today))
  return READY_GUESS + (fresh - READY_GUESS) * 0.5 ** (overdue / READY_FORGET_HALF_LIFE_DAYS)
}

/** Probability of each score 0..n, given each question's independent chance. */
export function scoreDistribution(chances: readonly number[]): number[] {
  let dist = [1]
  for (const p of chances) {
    const next = new Array<number>(dist.length + 1).fill(0)
    dist.forEach((d, k) => {
      next[k] += d * (1 - p)
      next[k + 1] += d * p
    })
    dist = next
  }
  return dist
}

function percentile(dist: readonly number[], q: number): number {
  let sum = 0
  for (let k = 0; k < dist.length; k++) {
    sum += dist[k]
    if (sum >= q) return k
  }
  return dist.length - 1
}

/** Null until the player has answered something in this pool. */
export function predictExam(pool: Pool, cards: Cards, today: string): Readiness | null {
  const seenCards = pool.questions.flatMap((q) => cards[q.id] ?? [])
  if (!seenCards.length) return null
  const poolUnseen = unseenChance(seenCards, READY_GUESS, READY_POOL_PRIOR)

  const groups = pool.subelements.flatMap((se) =>
    se.groups.map<GroupReadiness>((g) => {
      const own = pool.questions.filter((q) => q.group === g.id).map((q): Card | undefined => cards[q.id])
      const ownSeen = own.filter((c) => c !== undefined)
      const unseen = unseenChance(ownSeen, poolUnseen, READY_GROUP_PRIOR)
      const sum = own.reduce((n, c) => n + (c ? cardChance(c, today) : unseen), 0)
      return { id: g.id, title: g.title, subelement: se.id, chance: sum / own.length, seen: ownSeen.length, total: own.length }
    }),
  )

  const chances = groups.map((g) => g.chance)
  const dist = scoreDistribution(chances)
  const low = percentile(dist, READY_RANGE_TAIL)
  const high = percentile(dist, 1 - READY_RANGE_TAIL)
  const passRate = pool.passMark / pool.examLength
  return {
    score: Math.round(chances.reduce((a, b) => a + b, 0)),
    low,
    high,
    verdict: low >= pool.passMark ? 'pass' : high < pool.passMark ? 'fail' : 'close',
    seen: seenCards.length,
    total: pool.questions.length,
    groups,
    weak: groups.filter((g) => g.chance < passRate).sort((a, b) => a.chance - b.chance),
  }
}
