import { describe, expect, it } from 'vitest'
import { POOL_ORDER, POOLS, QUESTIONS_BY_ID, skillInfo, subelementFor, TOPIC_IDS, topicOf } from '../data/pool'
import { fictionalCallSign, parseCallSign } from './callsign'
import {
  DAILY_SCRAP, EVENT_LENGTH, EVENT_MAX_PER_DAY, EVENT_MIN_ANSWERS, EVENT_SCRAP_RIGHT, EVENT_SCRAP_WRONG, EVENT_WIN, EVENT_WIN_SCRAP, MORSE_DAILY_SCRAP, MORSE_PASS, SCRAP_CORRECT,
} from './config'
import { advanceDaily, challengeFor, newDaily } from './daily'
import { addDays } from './dates'
import { eventQuestions, EVENTS, eventStrikes, newEventLog } from './events'
import { CALL_SIGN_LEVEL, lettersAt, MORSE, MORSE_LEVELS, morseRound, morseTiming } from './morse'
import { answerEvent, answerField, closeEvent, finishMorse, IDS_BY_SUBELEMENT, newSave, parseSave, setPool, startEvent, tick, type Save } from './save'

const today = '2026-12-31'
const zero = () => 0
const never = () => 0.999
const days = Array.from({ length: 400 }, (_, i) => addDays(today, i))
const right = (id: string) => QUESTIONS_BY_ID.get(id)!.correct

describe('call sign', () => {
  it('cleans up valid ones and rejects the rest', () => {
    expect(parseCallSign(' q7abc ')).toBe('Q7ABC')
    expect(parseCallSign('W1AW/4')).toBe('W1AW/4')
    for (const bad of ['', 'AB', 'TOOLONGCALL', 'A B C', '<b>', 'A//B', '/AB', 'É1ABC']) expect(parseCallSign(bad), bad).toBeNull()
  })
  it('only suggests signs that can never be issued', () => {
    for (let i = 0; i < 50; i++) expect(parseCallSign(fictionalCallSign(Math.random))).toMatch(/^Q\d[A-Z]{3}$/)
  })
})

describe('daily transmission', () => {
  it('is fixed for a day and varies across days', () => {
    expect(challengeFor(today)).toEqual(challengeFor(today))
    const all = days.map(challengeFor)
    expect(new Set(all.map((c) => `${c.run} ${c.topic === null}`)).size).toBe(4)
    expect(new Set(all.map((c) => c.topic)).size).toBe(11)
  })
  it('pays once, on the finishing answer', () => {
    const day = days.find((d) => challengeFor(d).topic === null && !challengeFor(d).run)!
    let save = newSave(day)
    let paid = 0
    for (const id of POOLS.extra.questions.slice(0, 20).map((q) => q.id)) {
      const r = answerField(save, id, right(id), day, never)
      paid += r.outcome.dailyScrap
      save = r.save
    }
    expect(paid).toBe(DAILY_SCRAP)
    expect(save.daily).toMatchObject({ done: true, completed: 1 })
  })
  it('restarts a run on a miss, but never a plain count, and ignores other topics', () => {
    const run = days.find((d) => challengeFor(d).run && challengeFor(d).topic)!
    const topic = challengeFor(run).topic!
    let d = advanceDaily(newDaily(run), run, topic, true).daily
    d = advanceDaily(d, run, topic === '1' ? '2' : '1', false).daily
    expect(d.progress).toBe(1)
    expect(advanceDaily(d, run, topic, false).daily.progress).toBe(0)
    const plain = days.find((x) => !challengeFor(x).run && !challengeFor(x).topic)!
    expect(advanceDaily({ ...newDaily(plain), progress: 3 }, plain, '1', false).daily.progress).toBe(3)
  })
  it('starts over the next day and keeps the total', () => {
    const next = addDays(today, 1)
    const { daily } = advanceDaily({ date: today, progress: 9, done: true, completed: 4 }, next, 'none', false)
    expect(daily).toMatchObject({ date: next, done: false, completed: 4, progress: 0 })
  })
})

describe('wasteland events', () => {
  const withEvent = (scrap = 100): Save => startEvent({ ...newSave(today), scrap }, today, zero)
  const play = (save: Save, correct: number) => {
    let last
    for (let i = 0; i < EVENT_LENGTH; i++) {
      const c = right(save.event!.ids[i])
      last = answerEvent(save, i < correct ? c : (c + 1) % 4, today, zero)
      save = last.save
    }
    return last!
  }

  it('has exactly one event per topic', () => {
    expect(EVENTS.map((e) => e.topic).sort()).toEqual([...TOPIC_IDS].sort())
    for (const p of POOL_ORDER) for (const t of TOPIC_IDS) expect(skillInfo(subelementFor(p, t))).toBe(skillInfo(t))
  })
  it('waits for some study first and stops at the daily limit', () => {
    const log = newEventLog(today)
    expect(eventStrikes(log, today, EVENT_MIN_ANSWERS - 1, zero)).toBe(false)
    expect(eventStrikes(log, today, EVENT_MIN_ANSWERS, zero)).toBe(true)
    expect(eventStrikes(log, today, EVENT_MIN_ANSWERS, never)).toBe(false)
    expect(eventStrikes({ ...log, today: EVENT_MAX_PER_DAY }, today, 999, zero)).toBe(false)
    expect(eventStrikes({ ...log, today: EVENT_MAX_PER_DAY }, addDays(today, 1), EVENT_MIN_ANSWERS, zero)).toBe(true)
  })
  it('breaks out during study, on the selected pool', () => {
    let save = setPool(newSave(today), 'general-2027')
    const ids = POOLS['general-2027'].questions.map((q) => q.id)
    for (let i = 0; i < EVENT_MIN_ANSWERS; i++) save = answerField(save, ids[i], right(ids[i]), today, zero).save
    expect(save.event).toMatchObject({ pool: 'general-2027', subelement: '27:G1', date: today })
    expect(new Set(save.event!.ids).size).toBe(EVENT_LENGTH)
    expect(save.event!.ids.every((id) => QUESTIONS_BY_ID.get(id)!.subelement === '27:G1')).toBe(true)
    // One at a time.
    expect(answerField(save, ids[9], right(ids[9]), today, zero).outcome.event).toBeNull()
  })
  it('can follow a finished event whose results were never dismissed', () => {
    const save = play(withEvent(), 5).save
    const id = POOLS.extra.questions[0].id
    const later = { ...save, days: { [today]: 50 } }
    expect(answerField(later, id, right(id), today, zero).outcome.event).not.toBeNull()
  })
  it('asks about questions already met before new ones', () => {
    const ids = IDS_BY_SUBELEMENT.E1
    const met = [ids[7], ids[20]]
    const card = { stage: 'learning', streak: 0, reviews: 0, dueStep: 0, dueDate: today, missedPending: false, seen: 1, correct: 0 } as const
    expect(eventQuestions(ids, Object.fromEntries(met.map((id) => [id, card])), Math.random).slice(0, 2).sort()).toEqual([...met].sort())
  })
  it('pays for right answers, with a bonus for beating it', () => {
    const { save, outcome } = play(withEvent(), 5)
    const net = 5 * EVENT_SCRAP_RIGHT + EVENT_WIN_SCRAP
    expect(outcome).toMatchObject({ finished: true, won: true, winBonus: EVENT_WIN_SCRAP })
    expect(save.event!.net).toBe(net)
    expect(save.scrap - save.daily.completed * DAILY_SCRAP).toBe(100 + net + 5 * SCRAP_CORRECT)
    expect(save.eventLog).toMatchObject({ faced: 1, won: 1 })
  })
  it('needs the full win count', () => {
    expect(play(withEvent(), EVENT_WIN).outcome.won).toBe(true)
    expect(play(withEvent(), EVENT_WIN - 1).outcome.won).toBe(false)
  })
  it('takes Scrap for wrong answers, and nothing else', () => {
    const before = { ...withEvent(), xp: 500, badges: { survivor: today }, outpost: { ...newSave(today).outpost, tower: 2 } }
    const { save } = play(before, 0)
    expect(save.scrap).toBe(100 - 5 * EVENT_SCRAP_WRONG)
    expect(save).toMatchObject({ xp: 500, supplies: before.supplies, outpost: before.outpost, badges: before.badges })
  })
  it('never takes Scrap below zero', () => {
    const { save } = play(withEvent(7), 0)
    expect(save.scrap).toBe(0)
    expect(save.event!.net).toBe(-7)
  })
  it('can be let pass for free, and passes by itself at the end of the day', () => {
    const save = withEvent()
    expect(closeEvent(save)).toEqual({ ...save, event: null })
    expect(tick(save, today).save.event).not.toBeNull()
    const next = tick(save, addDays(today, 1)).save
    expect(next.event).toBeNull()
    expect(next.scrap).toBe(100)
  })
  it('leaves ordinary wrong answers free', () => {
    const id = POOLS.extra.questions[0].id
    expect(answerField({ ...newSave(today), scrap: 50 }, id, (right(id) + 1) % 4, today, never).save.scrap).toBe(50)
  })
})

describe('morse', () => {
  it('covers every letter and digit once, with unique codes', () => {
    expect([...lettersAt(CALL_SIGN_LEVEL)].sort().join('')).toBe('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    expect(new Set(Object.values(MORSE)).size).toBe(36)
  })
  it('uses standard timing', () => {
    // A (.-) then E (.): dot, gap 1, dash 3, gap 3, dot
    expect(morseTiming('AE', 10)).toEqual([{ start: 0, length: 10 }, { start: 20, length: 30 }, { start: 80, length: 10 }])
  })
  it('only sends unlocked characters, never twice in a row', () => {
    for (let level = 0; level < CALL_SIGN_LEVEL; level++) {
      const r = morseRound(level, Math.random, 60)
      expect(r.every((c, i) => lettersAt(level).includes(c) && c !== r[i - 1])).toBe(true)
    }
  })
  it('unlocks one level at a time and caps daily Scrap', () => {
    let save = newSave(today)
    expect(finishMorse(save, 0, MORSE_PASS - 1, today)).toMatchObject({ unlocked: false })
    let scrap = 0
    for (let i = 0; i < 10; i++) {
      const r = finishMorse(save, save.morse.level, 10, today)
      scrap += r.scrap
      save = r.save
    }
    expect(save.morse.level).toBe(MORSE_LEVELS.length - 1)
    expect(scrap).toBe(MORSE_DAILY_SCRAP)
    expect(finishMorse(save, 0, 10, addDays(today, 1)).scrap).toBeGreaterThan(0)
    expect(save).toMatchObject({ xp: 0, cards: {}, days: {} })
  })
})

describe('save version 5', () => {
  it('upgrades a version 4 save without touching what was in it', () => {
    const { callSign, daily, event, eventLog, morse, ...old } = { ...newSave(today), scrap: 321, xp: 99, badges: { survivor: today } }
    void [callSign, daily, event, eventLog, morse]
    const up = parseSave(JSON.stringify({ ...old, version: 4 }))
    expect(up).toEqual({ ...newSave(today), scrap: 321, xp: 99, badges: { survivor: today } })
    expect(topicOf('27:G5')).toBe('5')
  })
})
