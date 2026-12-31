import { useState } from 'react'
import { CALL_SIGN_MAX, CALL_SIGN_MIN, fictionalCallSign, parseCallSign } from '../game/callsign'
import { useGame } from '../store'
import { Button } from './kit'

export function CallSign() {
  const callSign = useGame((s) => s.save.callSign)
  const setCallSign = useGame((s) => s.setCallSign)
  const [draft, setDraft] = useState<string | null>(null)

  if (draft === null) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3">
        <div className="min-w-0 flex-1 text-sm text-sand-dim">
          {callSign ? (
            <>
              On the air as <span className="font-bold tracking-[0.12em] text-signal">{callSign}</span>
            </>
          ) : (
            'Every survivor on the air needs a call sign.'
          )}
        </div>
        <Button onClick={() => setDraft(callSign ?? '')}>{callSign ? 'Change' : 'Choose call sign'}</Button>
      </div>
    )
  }

  const parsed = parseCallSign(draft)
  return (
    <form
      className="mt-4 border-t border-line pt-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!parsed) return
        setCallSign(parsed)
        setDraft(null)
      }}
    >
      <label className="label" htmlFor="callsign">
        Your call sign
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="callsign"
          value={draft}
          onChange={(e) => setDraft(e.target.value.toUpperCase())}
          maxLength={CALL_SIGN_MAX}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="w-36 rounded-sm border border-line bg-dust px-2 py-1 text-base tracking-[0.12em] text-signal"
        />
        <Button type="submit" variant="primary" disabled={!parsed}>
          Save
        </Button>
        <Button onClick={() => setDraft(fictionalCallSign(Math.random))}>Random</Button>
        <Button onClick={() => setDraft(null)}>Cancel</Button>
      </div>
      <p className="mt-2 text-xs text-static">
        {CALL_SIGN_MIN}–{CALL_SIGN_MAX} letters and numbers. Random ones start with Q, which no real station is ever given. Got your license? Use your real one. It stays in your save.
      </p>
    </form>
  )
}
