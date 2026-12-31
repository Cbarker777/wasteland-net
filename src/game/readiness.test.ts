import { describe, expect, it } from 'vitest'
import { POOL_ORDER, POOLS } from '../data/pool'
import { READY_FORGET_HALF_LIFE_DAYS, READY_GUESS, READY_LONG, READY_POOL_PRIOR } from './config'
import { addDays } from './dates'
import { cardChance, predictExam, scoreDistribution, unseenChance } from './readiness'
import type { Card, Cards } from './srs'

const today = '2026-12-31'
const card = (over: Partial<Card> = {}): Card => ({
  stage: 'long', streak: 5, reviews: 0, dueStep: 0, dueDate: addDays(today, 10), missedPending: false, seen: 5, correct: 5, ...over,
})
const missed = card({ stage: 'learning', streak: 0, seen: 1, correct: 0, missedPending: true })
const all = (pool: keyof typeof POOLS, c: Card): Cards => Object.fromEntries(POOLS[pool].questions.map((q) => [q.id, c]))

describe('score distribution', () => {
  it('matches the binomial when every chance is equal', () => {
    expect(scoreDistribution([0.5, 0.5, 0.5])).toEqual([0.125, 0.375, 0.375, 0.125])
  })
  it('sums to 1 for mixed chances', () => {
    expect(scoreDistribution([0.1, 0.9, 0.35, 0.6]).reduce((a, b) => a + b)).toBeCloseTo(1)
  })
})

describe('card chance', () => {
  it('rises with every step of learning', () => {
    const steps = [
      missed,
      card({ stage: 'learning', streak: 1 }),
      card({ stage: 'learning', streak: 2 }),
      card({ stage: 'medium', reviews: 0 }),
      card({ stage: 'medium', reviews: 1 }),
      card(),
    ].map((c) => cardChance(c, today))
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1])
  })
  it('fades toward a guess once a review is overdue, and not before', () => {
    expect(cardChance(card({ dueDate: today }), today)).toBeCloseTo(READY_LONG)
    expect(cardChance(card({ dueDate: addDays(today, -READY_FORGET_HALF_LIFE_DAYS) }), today)).toBeCloseTo((READY_LONG + READY_GUESS) / 2)
    expect(cardChance(card({ dueDate: '2016-01-01' }), today)).toBeCloseTo(READY_GUESS)
  })
  it('treats unseen questions as guesses until results show prior knowledge', () => {
    const pool = (cards: Card[]) => unseenChance(cards, READY_GUESS, READY_POOL_PRIOR)
    expect(pool([])).toBe(READY_GUESS)
    expect(pool(Array(200).fill(missed))).toBe(READY_GUESS)
    expect(pool([card()])).toBeLessThan(0.3)
    expect(pool(Array(200).fill(card()))).toBeGreaterThan(0.9)
  })
})

describe('exam prediction', () => {
  it.each(POOL_ORDER)('%s: no prediction before any answers, one group per exam question after', (id) => {
    const pool = POOLS[id]
    expect(predictExam(pool, {}, today)).toBeNull()
    const r = predictExam(pool, { [pool.questions[0].id]: missed }, today)!
    expect(r.groups.length).toBe(pool.examLength)
    expect(r).toMatchObject({ verdict: 'fail', seen: 1, total: pool.questions.length })
    expect(r.score).toBeLessThan(pool.passMark / 2)
  })

  it.each(POOL_ORDER)('%s: a fully learned pool is a likely pass with no weak groups', (id) => {
    const r = predictExam(POOLS[id], all(id, card()), today)!
    expect(r.verdict).toBe('pass')
    expect(r.score).toBe(Math.round(POOLS[id].examLength * READY_LONG))
    expect(r.weak).toEqual([])
    expect(r.low).toBeLessThanOrEqual(r.score)
    expect(r.high).toBeGreaterThanOrEqual(r.score)
  })

  it('is too close to call when the likely range straddles the pass mark', () => {
    const r = predictExam(POOLS.general, all('general', card({ stage: 'learning', streak: 2 })), today)!
    expect(r.low).toBeLessThan(26)
    expect(r.high).toBeGreaterThanOrEqual(26)
    expect(r.verdict).toBe('close')
  })

  it('names the one group that is weak', () => {
    const cards = all('extra', card())
    for (const q of POOLS.extra.questions) if (q.group === 'E5B') cards[q.id] = missed
    expect(predictExam(POOLS.extra, cards, today)!.weak.map((g) => g.id)).toEqual(['E5B'])
  })

  it('flags a mostly unseen group with misses even when the rest of the pool is strong', () => {
    const cards = all('general', card())
    const group = POOLS.general.questions.filter((q) => q.group === 'G5B')
    group.forEach((q, i) => {
      if (i < 4) cards[q.id] = i % 2 ? missed : card()
      else delete cards[q.id]
    })
    expect(predictExam(POOLS.general, cards, today)!.weak.map((g) => g.id)).toEqual(['G5B'])
  })

  it('keeps the two General pools apart', () => {
    expect(predictExam(POOLS['general-2027'], all('general', card()), today)).toBeNull()
  })
})
