import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PoolId, SubelementId } from './data/pool'
import type { Badge } from './game/badges'
import { dateKey } from './game/dates'
import type { StructureId } from './game/outpost'
import type { Rank } from './game/progression'
import { trackEvent } from './analytics'
import { displayId, poolOf, QUESTIONS_BY_ID } from './data/pool'
import { DAILY_GOAL } from './game/config'
import { EVENTS_BY_ID } from './game/events'
import type { KeySettings } from './game/keyer'
import { sentRight, type MorseAnswer, type MorseKind, type SendTry } from './game/morse'
import * as game from './game/save'

export type Screen = 'base' | 'outpost' | 'study' | 'boss' | 'skills' | 'badges' | 'log' | 'event' | 'morse'
export type Focus = SubelementId | 'all'

export type Toast = { id: number; kind: 'badge' | 'rank' | 'daily' | 'event'; title: string; body: string }

type State = {
  save: game.Save
  screen: Screen
  focus: Focus
  toasts: Toast[]
  go: (screen: Screen, focus?: Focus) => void
  setFocus: (focus: Focus) => void
  setPool: (pool: PoolId) => void
  tick: () => void
  answerStudy: (id: string, choice: number) => game.FieldOutcome
  setCallSign: (callSign: string) => void
  answerEvent: (choice: number) => game.EventOutcome
  closeEvent: () => void
  teachMorse: () => void
  finishMorse: (kind: MorseKind, answers: MorseAnswer[]) => { scrap: number; unlocked: boolean }
  setKey: (key: Partial<KeySettings>) => void
  finishSending: (kind: MorseKind, tries: SendTry[]) => { scrap: number }
  startBoss: () => void
  startMiniBoss: (subelement: SubelementId) => void
  answerBoss: (index: number, choice: number | null) => void
  abandonBoss: () => void
  submitBoss: () => game.BossOutcome
  build: (id: StructureId) => void
  importSave: (json: string) => void
  resetSave: () => void
  dismissToast: (id: number) => void
}

export const today = () => dateKey(new Date())

let toastId = 0
/** Sends badge and rank-up events; returns the toasts to show for them. */
function toastsFor(earned: Badge[], rankUp: Rank | null): Toast[] {
  for (const b of earned) trackEvent('badge', { badge: b.id })
  if (rankUp) trackEvent('rank-up', { rank: rankUp.id })
  const out: Toast[] = earned.map((b) => ({ id: ++toastId, kind: 'badge', title: `BADGE EARNED: ${b.name.toUpperCase()}`, body: b.description }))
  if (rankUp) out.unshift({ id: ++toastId, kind: 'rank', title: `RANK UP: ${rankUp.name.toUpperCase()}`, body: rankUp.flavor })
  return out
}

/** Toast for finishing the daily transmission, if this answer did. */
function dailyToast(scrap: number): Toast[] {
  if (!scrap) return []
  trackEvent('daily-transmission')
  return [{ id: ++toastId, kind: 'daily', title: 'DAILY TRANSMISSION COMPLETE', body: `+${scrap} scrap. A new one comes in tomorrow.` }]
}

/** Tracking shared by every question answered with feedback. */
function trackAnswer(id: string, o: game.AnswerOutcome, answersToday: number) {
  trackEvent('answer', { pool: poolOf(id), subelement: displayId(QUESTIONS_BY_ID.get(id)!.subelement), correct: o.correct })
  if (answersToday === DAILY_GOAL) trackEvent('daily-goal')
  if (o.graduated) trackEvent('graduate', { pool: poolOf(id), to: o.graduated })
}

export const useGame = create<State>()(
  persist(
    (set, get) => ({
      save: game.newSave(today()),
      screen: 'base',
      focus: 'all',
      toasts: [],
      go: (screen, focus) => set((s) => ({ screen, focus: focus ?? s.focus })),
      setFocus: (focus) => set({ focus }),
      setPool: (pool) => {
        if (pool !== get().save.pool) trackEvent('pool-select', { pool })
        set((s) => ({ save: game.setPool(s.save, pool), focus: 'all' }))
      },
      tick: () => {
        const r = game.tick(get().save, today())
        if (r.save !== get().save) set((s) => ({ save: r.save, toasts: [...s.toasts, ...toastsFor(r.earned, null)] }))
      },
      answerStudy: (id, choice) => {
        const r = game.answerField(get().save, id, choice, today(), Math.random)
        const o = r.outcome
        trackAnswer(id, o, r.save.days[today()])
        const alert: Toast[] = o.event ? [{ id: ++toastId, kind: 'event', title: `EVENT: ${EVENTS_BY_ID[o.event.kind].name.toUpperCase()}`, body: 'Scrap is on the line. Respond when you are ready.' }] : []
        set((s) => ({ save: r.save, toasts: [...s.toasts, ...toastsFor(o.earned, o.rankUp), ...dailyToast(o.dailyScrap), ...alert] }))
        return o
      },
      // Typed by the player, so it's never sent to analytics.
      setCallSign: (callSign) => set((s) => ({ save: game.setCallSign(s.save, callSign) })),
      answerEvent: (choice) => {
        const e = get().save.event!
        const id = e.ids[e.answers.indexOf(null)]
        const r = game.answerEvent(get().save, choice, today(), Math.random)
        const o = r.outcome
        trackAnswer(id, o, r.save.days[today()])
        if (o.finished) trackEvent('wasteland-event', { event: e.kind, score: r.save.event!.correct, won: o.won })
        set((s) => ({ save: r.save, toasts: [...s.toasts, ...toastsFor(o.earned, o.rankUp), ...dailyToast(o.dailyScrap)] }))
        return o
      },
      closeEvent: () => set((s) => ({ save: game.closeEvent(s.save) })),
      teachMorse: () => set((s) => ({ save: game.teachMorse(s.save) })),
      setKey: (key) => set((s) => ({ save: game.setKey(s.save, key) })),
      finishSending: (kind, tries) => {
        const { save, scrap } = game.finishSending(get().save, tries, today())
        const { mode, wpm } = save.morse.key
        trackEvent('morse-send', { kind, mode, wpm, letters: save.morse.taught.length, score: sentRight(tries) })
        set({ save })
        return { scrap }
      },
      finishMorse: (kind, answers) => {
        const { save, scrap, unlocked } = game.finishMorse(get().save, kind, answers, today())
        trackEvent('morse-round', { kind, letters: save.morse.taught.length, score: answers.filter((a) => a.sent === a.given).length })
        set({ save })
        return { scrap, unlocked }
      },
      startBoss: () => set((s) => ({ save: game.startBoss(s.save, today(), Math.random) })),
      startMiniBoss: (subelement) => set((s) => ({ save: game.startMiniBoss(s.save, subelement, today(), Math.random), screen: 'boss' })),
      answerBoss: (index, choice) => set((s) => ({ save: game.answerBoss(s.save, index, choice) })),
      abandonBoss: () => set((s) => ({ save: game.abandonBoss(s.save) })),
      submitBoss: () => {
        const r = game.submitBoss(get().save, today(), Math.random)
        const o = r.outcome
        trackEvent(o.subelement ? 'mini-boss' : 'boss-battle', {
          pool: o.pool,
          ...(o.subelement ? { subelement: displayId(o.subelement) } : {}),
          score: o.score.correct,
          total: o.score.total,
          passed: o.score.passed,
        })
        set((s) => ({ save: r.save, toasts: [...s.toasts, ...toastsFor(r.outcome.earned, r.outcome.rankUp)] }))
        return r.outcome
      },
      build: (id) => {
        const r = game.build(get().save, id, today())
        trackEvent('build', { structure: id, level: r.save.outpost[id] })
        set((s) => ({ save: r.save, toasts: [...s.toasts, ...toastsFor(r.earned, null)] }))
      },
      importSave: (json) => {
        set({ save: game.parseSave(json) })
        trackEvent('save-import')
        get().tick()
      },
      resetSave: () => {
        trackEvent('save-reset')
        set({ save: game.newSave(today()), screen: 'base', focus: 'all' })
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'wasteland-net-save',
      version: game.SAVE_VERSION,
      partialize: (s) => ({ save: s.save }),
      migrate: (persisted) => {
        const p = persisted as { save: unknown }
        return { save: game.migrateSave(p.save) }
      },
    },
  ),
)
