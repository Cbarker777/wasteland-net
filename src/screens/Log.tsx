import { Fragment, useRef, useState } from 'react'
import { trackEvent } from '../analytics'
import { POOL_ORDER, POOLS } from '../data/pool'
import {
  DAILY_GOAL,
  DAILY_SCRAP,
  EVENT_LENGTH,
  EVENT_SCRAP_RIGHT,
  EVENT_SCRAP_WRONG,
  EVENT_WIN,
  EVENT_WIN_SCRAP,
  MORSE_DAILY_SCRAP,
  MORSE_PASS,
  MORSE_ROUND,
  GRADUATE_STREAK,
  LONG_FIRST_DAYS,
  MEDIUM_INTERVALS_DAYS,
  MISS_REQUEUE_MAX,
  MINI_LENGTH,
  MISS_REQUEUE_MIN,
  SCRAP_CORRECT,
  SCRAP_MINI_PASS,
  SUPPLIES_CORRECT,
  SUPPLIES_DECAY_FLAT,
  SUPPLIES_DECAY_PERCENT,
  SUPPLIES_RECOVERY_BONUS,
  XP_CORRECT,
} from '../game/config'
import { miniPassMark } from '../game/boss'
import { IDS_BY_POOL } from '../game/save'
import { countDays } from '../game/text'
import { longestStreak } from '../game/streak'
import { isInstalled } from '../offline/register'
import { today, useGame } from '../store'
import { Button, Panel } from '../ui/kit'
import { pct } from '../ui/util'

export function Log() {
  const save = useGame((s) => s.save)
  const importSave = useGame((s) => s.importSave)
  const resetSave = useGame((s) => s.resetSave)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [resetText, setResetText] = useState('')

  const cards = Object.values(save.cards)
  const seen = cards.reduce((n, c) => n + c.seen, 0)
  const correct = cards.reduce((n, c) => n + c.correct, 0)

  const exportSave = async () => {
    trackEvent('save-export')
    const name = `wasteland-net-save-${today()}.json`
    const blob = new Blob([JSON.stringify(save)], { type: 'application/json' })
    // Downloads are unreliable in iPhone Home Screen apps, so use the share sheet ("Save to Files") there.
    const file = new File([blob], name, { type: blob.type })
    if (isInstalled() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return // closed the share sheet
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    try {
      importSave(await file.text())
      setMsg('Save loaded.')
    } catch (e) {
      setMsg(`Could not load that file: ${(e as Error).message}`)
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel title="Service record">
        <dl className="grid grid-cols-2 gap-y-2 text-sm">
          {save.callSign && (
            <>
              <dt className="text-sand-dim">Call sign</dt>
              <dd className="text-signal">{save.callSign}</dd>
            </>
          )}
          <dt className="text-sand-dim">Answers logged</dt>
          <dd>{seen.toLocaleString()}</dd>
          <dt className="text-sand-dim">Accuracy</dt>
          <dd>{seen ? `${pct(correct, seen)}%` : '—'}</dd>
          {POOL_ORDER.map((p) => (
            <Fragment key={p}>
              <dt className="text-sand-dim">{POOLS[p].name} seen</dt>
              <dd>
                {IDS_BY_POOL[p].filter((id) => save.cards[id]).length} / {POOLS[p].questions.length}
              </dd>
            </Fragment>
          ))}
          <dt className="text-sand-dim">Longest streak</dt>
          <dd>{countDays(longestStreak(save.days))}</dd>
          <dt className="text-sand-dim">Boss battles</dt>
          <dd>{save.bossHistory.length}</dd>
          <dt className="text-sand-dim">Events beaten</dt>
          <dd>
            {save.eventLog.won} / {save.eventLog.faced}
          </dd>
          <dt className="text-sand-dim">Daily transmissions</dt>
          <dd>{save.daily.completed}</dd>
          <dt className="text-sand-dim">Morse copied</dt>
          <dd>{save.morse.copied.toLocaleString()}</dd>
          <dt className="text-sand-dim">Morse sent</dt>
          <dd>{save.morse.sent.toLocaleString()}</dd>
          <dt className="text-sand-dim">On the air since</dt>
          <dd>{save.createdAt}</dd>
        </dl>
        <p className="mt-4 text-xs text-static">
          Question pools: {POOL_ORDER.map((p) => POOLS[p].version).join('; ')}. Source: NCVEC, public domain.
        </p>
        {typeof window !== 'undefined' && window.umami && (
          <p className="mt-2 text-xs text-static">
            Anonymous usage stats are on: this server's owner sees which screens and game events get used. No names, no cookies, nothing you type.
          </p>
        )}
      </Panel>

      <Panel title="Save file">
        <p className="text-sm text-sand-dim">
          Progress is saved in this browser only. To move it to another device or keep a backup, export it here and import it on the other device.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={exportSave}>Export save</Button>
          <Button onClick={() => fileRef.current?.click()}>Import save</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
        {msg && <p className="mt-2 text-xs text-signal">{msg}</p>}
        <div className="mt-5 border-t border-line pt-3">
          <label className="label" htmlFor="reset">
            Wipe progress: type RESET
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="reset"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              className="w-32 rounded-sm border border-line bg-dust px-2 py-1 text-sm"
              autoComplete="off"
            />
            <Button
              variant="danger"
              disabled={resetText !== 'RESET'}
              onClick={() => {
                resetSave()
                setResetText('')
              }}
            >
              Wipe
            </Button>
          </div>
        </div>
      </Panel>

      <OfflinePanel />

      <Panel title="Field manual" className="md:col-span-2">
        <div className="grid gap-4 text-sm leading-relaxed text-sand-dim md:grid-cols-2">
          <Rule title="Scavenging (study)">
            A missed question comes back within {MISS_REQUEUE_MIN}–{MISS_REQUEUE_MAX} questions. Answer it {GRADUATE_STREAK} times in a row to move it to the
            medium-term pool (reviews after {MEDIUM_INTERVALS_DAYS.join(' and ')} days). Keep getting it right and it goes to the long-term cache, where it resurfaces
            about every {LONG_FIRST_DAYS}+ days. A miss at any point sends it back to training.
          </Rule>
          <Rule title="Rank and skills">
            Every correct answer earns {XP_CORRECT} XP, plus a bonus when a question moves up a pool. XP sets your survivor rank. Each sub-element is its own skill
            that levels up as its questions move into long-term review. It reaches level 10 when every question is there.
          </Rule>
          <Rule title="Supplies">
            You lose {SUPPLIES_DECAY_FLAT} + {SUPPLIES_DECAY_PERCENT * 100}% of your stockpile every day. Correct answers add {SUPPLIES_CORRECT}. Answering a question you
            previously missed adds {SUPPLIES_RECOVERY_BONUS} more. Wrong answers cost nothing. At zero the radio drops to low power until you study again. That's all
            that happens.
          </Rule>
          <Rule title="Mini bosses">
            From the Skills screen, fight one sub-element's mini boss: {MINI_LENGTH} questions spread across its question groups, no feedback until you submit, and{' '}
            {miniPassMark(MINI_LENGTH)} to pass. Misses go into your study queue. Wins pay {SCRAP_MINI_PASS} bonus Scrap but don't count toward skill levels, which
            only come from spaced repetition over days.
          </Rule>
          <Rule title="Outpost">
            Every correct answer also brings back {SCRAP_CORRECT} Scrap, with more when a question moves up a pool or you pass a boss battle. Scrap never decays, but wasteland events can take some.
            Spend it on the Outpost screen. Each structure has 3 levels and a small perk that adjusts Supplies or Scrap. None of them make questions easier.
          </Rule>
          <Rule title="Daily transmission">
            One small challenge a day, shown on Base. Finish it for {DAILY_SCRAP} Scrap. Study and event answers count; boss battles don't.
          </Rule>
          <Rule title="Wasteland events">
            Now and then trouble breaks out while you study: {EVENT_LENGTH} questions on one topic. Each right answer wins {EVENT_SCRAP_RIGHT} extra Scrap and each wrong
            one costs {EVENT_SCRAP_WRONG}. Get {EVENT_WIN} right for {EVENT_WIN_SCRAP} more. Events are the only place a wrong answer costs anything, and they only take
            Scrap you're holding. Letting one pass is free, and it moves on by itself at midnight.
          </Rule>
          <Rule title="Morse lessons">
            Two letters to start, then one more each time you copy {MORSE_PASS} of {MORSE_ROUND}. Every new sound is played for you before it's quizzed. Pays up to{' '}
            {MORSE_DAILY_SCRAP} Scrap a day, listening and sending together. To send, use a key adapter that acts as the two Ctrl keys, or the Ctrl keys themselves.
          </Rule>
          <Rule title="Boss battle">
            One question from each question group, matching the real exam:{' '}
            {POOL_ORDER.map((p) => `${POOLS[p].name} is ${POOLS[p].examLength} questions with ${POOLS[p].passMark} to pass`).join(', ')}. Misses go straight into
            your study queue. XP, rank, Supplies, and streaks are shared
            across pools; skills, boss battles, and mastery badges belong to the pool you pick on Base. A day
            counts toward your streak once you answer {DAILY_GOAL} questions.
          </Rule>
        </div>
      </Panel>
    </div>
  )
}

/** How to install and use the game offline. Shorter once it's running from the Home Screen icon. */
function OfflinePanel() {
  if (isInstalled()) {
    return (
      <Panel title="Off the grid" right="Installed" className="md:col-span-2">
        <ul className="grid list-disc gap-2 pl-5 text-sm leading-relaxed text-sand-dim">
          <li>The whole game works without a signal once you've opened it online for a few seconds. To check, turn on airplane mode, close the app fully, and reopen it.</li>
          <li>On iPhone, this app keeps its own save, separate from Safari. To bring progress over, export it in Safari, then use Import save here.</li>
          <li>New versions download when you open the app online. If one doesn't appear, close the app fully and reopen it.</li>
          <li>Deleting the app deletes its save, so export a backup now and then.</li>
        </ul>
      </Panel>
    )
  }
  return (
    <Panel title="Off the grid" right="Install and play offline" className="md:col-span-2">
      <p className="text-sm text-sand-dim">Put the game on your phone and it works with no signal at all.</p>
      <div className="mt-3 grid gap-5 text-sm leading-relaxed text-sand-dim md:grid-cols-2">
        <div>
          <h3 className="mb-1 text-signal">iPhone</h3>
          <ol className="grid list-decimal gap-1.5 pl-5">
            <li>In Safari, tap Export save above and save the file.</li>
            <li>Tap Share, then Add to Home Screen.</li>
            <li>Open the game from the new icon while you're online, and give it a few seconds to download.</li>
            <li>In the new app, come back to this page, tap Import save, and pick the file.</li>
          </ol>
          <p className="mt-2 text-xs text-static">The app keeps its own save, separate from Safari, so study from the icon after that.</p>
        </div>
        <div>
          <h3 className="mb-1 text-signal">Android</h3>
          <ol className="grid list-decimal gap-1.5 pl-5">
            <li>In Chrome, tap Export save above for a backup.</li>
            <li>Open the menu and tap Add to Home screen or Install app.</li>
            <li>Open the game from the new icon while you're online, and give it a few seconds to download.</li>
          </ol>
        </div>
      </div>
      {!window.isSecureContext && <p className="mt-3 text-xs text-rust">This address isn't HTTPS, so offline play won't work from here. Open the game's https:// address first.</p>}
    </Panel>
  )
}

function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-signal">{title}</h3>
      <p>{children}</p>
    </div>
  )
}
