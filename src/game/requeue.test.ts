import { expect, it } from 'vitest'
import { QUESTIONS_BY_ID } from '../data/pool'
import { answerStudy, IDS_BY_POOL, newSave, setPool, startBoss, submitBoss } from './save'
import { pickNext } from './srs'

it('brings Extra misses back in 3 to 5 questions after two blank boss battles', () => {
  const today = '2026-09-26'
  let seed = 11
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let save = setPool(newSave(today), 'extra')
  for (let i = 0; i < 2; i++) save = submitBoss(startBoss(save, today, rng), today, rng).save

  const missedAt = new Map<string, number>()
  const waits: number[] = []
  let lastId: string | null = null
  for (let turn = 1; turn <= 300; turn++) {
    const id: string = pickNext(IDS_BY_POOL.extra, save.cards, { step: save.step + 1, today, rng, lastId })!.id
    if (missedAt.has(id)) waits.push(turn - missedAt.get(id)!)
    missedAt.delete(id)
    const right = QUESTIONS_BY_ID.get(id)!.correct
    const correct = rng() < 0.5
    save = answerStudy(save, id, correct ? right : (right + 1) % 4, today, rng).save
    if (!correct) missedAt.set(id, turn)
    lastId = id
  }
  expect(waits.length).toBeGreaterThan(100)
  expect(Math.min(...waits)).toBeGreaterThanOrEqual(3)
  expect(Math.max(...waits)).toBeLessThanOrEqual(5)
})
