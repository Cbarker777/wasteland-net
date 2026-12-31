/** Every tunable number in the game lives here. */

// ── Spaced repetition ──
/** A missed question comes back within this many questions (inclusive). */
export const MISS_REQUEUE_MIN = 3
export const MISS_REQUEUE_MAX = 5
/** A learning question answered correctly comes back after this many. */
export const LEARN_REQUEUE_MIN = 7
export const LEARN_REQUEUE_MAX = 11
/** Correct answers in a row to graduate from learning to the medium-term pool. */
export const GRADUATE_STREAK = 3
/** Days until each medium-term review; after the last one it moves to long-term. */
export const MEDIUM_INTERVALS_DAYS = [2, 5]
/** Long-term reviews: first interval, growth per success, and ceiling. */
export const LONG_FIRST_DAYS = 21
export const LONG_GROWTH = 1.6
export const LONG_MAX_DAYS = 120
/** Cap on how many questions can be in the learning loop before new ones stop entering. */
export const MAX_ACTIVE_LEARNING = 10

// ── Experience ──
export const XP_CORRECT = 10
export const XP_GRADUATE_MEDIUM = 15
export const XP_GRADUATE_LONG = 30

// ── Supplies ──
export const SUPPLIES_START = 60
export const SUPPLIES_CORRECT = 3
/** Extra Supplies for finally answering a previously-missed question correctly. */
export const SUPPLIES_RECOVERY_BONUS = 7
/** Daily decay: a flat amount plus a percentage of the stockpile. */
export const SUPPLIES_DECAY_FLAT = 5
export const SUPPLIES_DECAY_PERCENT = 0.02
/** Below this, the status bar warns that supplies are running low. */
export const SUPPLIES_LOW = 25

// ── Scrap (building material for the outpost; never decays) ──
export const SCRAP_CORRECT = 2
export const SCRAP_GRADUATE_MEDIUM = 3
export const SCRAP_GRADUATE_LONG = 5
/** Paid once per passed boss battle, before any Signal Bunker bonus. */
export const SCRAP_BOSS_PASS = 20
/** Paid for winning a mini boss (a single sub-element test). */
export const SCRAP_MINI_PASS = 8

// ── Mini bosses ──
export const MINI_LENGTH = 10
/** Same ratio as the real exams (26/35, 37/50). */
export const MINI_PASS_RATIO = 0.74

// ── Exam readiness (estimated chance of answering correctly today) ──
/** Four choices, no idea. */
export const READY_GUESS = 0.25
/** Learning cards, by correct answers in a row (0 = just missed). */
export const READY_LEARNING = [0.4, 0.6, 0.75]
/** Medium-term cards, by on-time reviews passed. */
export const READY_MEDIUM = [0.85, 0.9]
export const READY_LONG = 0.95
/** Days past a review date for a question to fade halfway back to a guess. */
export const READY_FORGET_HALF_LIFE_DAYS = 60
/** Seen questions in a pool it takes for results to count as much as "unseen = guess". */
export const READY_POOL_PRIOR = 20
/** Seen questions in a group it takes for its own results to count as much as the pool's. */
export const READY_GROUP_PRIOR = 4
/** The likely range leaves out this share of outcomes at each end. */
export const READY_RANGE_TAIL = 0.1
/** Weak question groups listed at once. */
export const READY_WEAK_SHOWN = 5

// ── Daily transmission ──
export const DAILY_SCRAP = 15
/** Correct answers needed: any topic, any topic in a row, one topic, one topic in a row. */
export const DAILY_ANY_GOAL = 12
export const DAILY_RUN_GOAL = 5
export const DAILY_TOPIC_GOAL = 5
export const DAILY_TOPIC_RUN_GOAL = 3

// ── Wasteland events (the only place a wrong answer costs anything) ──
export const EVENT_LENGTH = 5
/** Scrap per right answer, on top of the usual reward, and lost per wrong one. */
export const EVENT_SCRAP_RIGHT = 6
export const EVENT_SCRAP_WRONG = 5
/** Right answers needed to beat the event, and the bonus for it. */
export const EVENT_WIN = 4
export const EVENT_WIN_SCRAP = 10
/** After this many answers in a day (per event), each study answer has this chance of setting one off. */
export const EVENT_MIN_ANSWERS = 5
export const EVENT_CHANCE = 0.15
export const EVENT_MAX_PER_DAY = 2

// ── Morse lessons ──
export const MORSE_ROUND = 10
/** Copies needed in a letters round to open the next lesson. */
export const MORSE_PASS = 9
/** Signals in a letters round always given to the newest characters. */
export const MORSE_NEW_SHARE = 3
/** Most extra weight a troublesome character can build up. */
export const MORSE_MISS_CAP = 4
/** Words that must be spellable with the taught letters before word practice opens. */
export const MORSE_WORDS_MIN = 12
/** Digits taught before call sign practice opens (Q is needed too). */
export const MORSE_CALLS_DIGITS = 2
export const MORSE_SCRAP = 1
export const MORSE_DAILY_SCRAP = 15
/** 65 ms dots is about 18 words a minute. Slower letters teach counting instead of listening. */
export const MORSE_DOT_MS = 65
/** Dots of silence between the characters of a word (standard is 3). */
export const MORSE_LETTER_GAP = 10
export const MORSE_TONE_HZ = 600

// ── Morse key ──
export const KEY_MIN_WPM = 5
export const KEY_MAX_WPM = 35
export const KEY_DEFAULT_WPM = 13
/** Dots of silence that end a character: halfway between 1 (inside one) and 3 (between two). */
export const KEY_CHAR_GAP = 2
/** The same when only one character is wanted, so a slow hand isn't cut off. */
export const KEY_LONE_CHAR_GAP = 4
/** Dots of silence that end a word (standard is 7). */
export const KEY_WORD_GAP = 6

// ── Streaks and badges ──
/** Answers in a day for it to count toward the study streak. */
export const DAILY_GOAL = 10
export const STREAK_BADGES = [7, 30, 100]
/** Consecutive days with Supplies above zero for the survivor badge. */
export const SURVIVOR_DAYS = 30

// Boss battle length and pass mark come from each pool (src/data/pools/*.json).
