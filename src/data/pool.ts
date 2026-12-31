import extraJson from './pools/extra.json'
import generalJson from './pools/general.json'
import general2027Json from './pools/general-2027.json'
import technicianJson from './pools/technician.json'

export type PoolId = 'technician' | 'general' | 'general-2027' | 'extra'

/** "T1", "G1", "27:G1", "E7", … — unique across pools. Show it with `displayId`. */
export type SubelementId = string

export type Group = { id: string; title: string }

export type Subelement = {
  id: SubelementId
  name: string
  examQuestions: number
  groups: Group[]
}

export type Question = {
  id: string
  subelement: SubelementId
  group: string
  question: string
  answers: [string, string, string, string]
  correct: number
  refs?: string
  figure?: string
}

export type Pool = {
  id: PoolId
  name: string
  element: number
  version: string
  /** Exam dates this pool is used for, as YYYY-MM-DD. */
  validFrom: string
  validThrough: string
  examLength: number
  passMark: number
  /** Figure id ("E5-1", "T-2") → file name in public/figures/. */
  figureFiles: Record<string, string>
  subelements: Subelement[]
  questions: Question[]
}

export const POOL_ORDER: PoolId[] = ['technician', 'general', 'general-2027', 'extra']

/**
 * The 2027 General pool reuses the 2023 pool's ids (G1A01, …) for different
 * questions, so its question, group, and sub-element ids get this prefix when
 * loaded. Saves store the prefixed ids; never change it.
 */
const GENERAL_2027_PREFIX = '27:'

function withPrefix(pool: Pool, prefix: string): Pool {
  return {
    ...pool,
    subelements: pool.subelements.map((s) => ({ ...s, id: prefix + s.id, groups: s.groups.map((g) => ({ ...g, id: prefix + g.id })) })),
    questions: pool.questions.map((q) => ({ ...q, id: prefix + q.id, subelement: prefix + q.subelement, group: prefix + q.group })),
  }
}

/** The official NCVEC form of a question, group, or sub-element id, for showing to the player. */
export const displayId = (id: string) => id.slice(id.indexOf(':') + 1)

export const POOLS: Record<PoolId, Pool> = {
  technician: technicianJson as unknown as Pool,
  general: generalJson as unknown as Pool,
  'general-2027': withPrefix(general2027Json as unknown as Pool, GENERAL_2027_PREFIX),
  extra: extraJson as unknown as Pool,
}

export const QUESTIONS_BY_ID: ReadonlyMap<string, Question> = new Map(POOL_ORDER.flatMap((p) => POOLS[p].questions.map((q) => [q.id, q] as const)))

const POOL_BY_LETTER: Record<string, PoolId> = { T: 'technician', G: 'general', E: 'extra' }

/** Pool of a question or sub-element id, from its prefix. */
export const poolOf = (id: string): PoolId => (id.startsWith(GENERAL_2027_PREFIX) ? 'general-2027' : POOL_BY_LETTER[id[0]])

export const figureSrc = (q: Question) => (q.figure ? `figures/${POOLS[poolOf(q.id)].figureFiles[q.figure]}` : undefined)

/**
 * Visible area, in image pixels, for official figures that ship with wide blank
 * margins (unreadable on phones otherwise). Display only: the file is untouched.
 */
export type FigureCrop = { imageWidth: number; imageHeight: number; x: number; y: number; width: number; height: number }
const FIGURE_CROPS: Record<string, FigureCrop> = {
  'figures/G7-1-2027.jpg': { imageWidth: 2203, imageHeight: 1703, x: 400, y: 320, width: 1530, height: 1060 },
}
export const figureCrop = (q: Question): FigureCrop | undefined => FIGURE_CROPS[figureSrc(q) ?? '']

export const subelementIds = (pool: PoolId): SubelementId[] => POOLS[pool].subelements.map((s) => s.id)

export const ALL_SUBELEMENTS: SubelementId[] = POOL_ORDER.flatMap(subelementIds)

/**
 * All pools number their sub-elements by the same topics (x1 rules … x0
 * safety), so the wasteland flavor is keyed by that digit.
 */
const TOPICS: Record<string, { label: string; flavor: string; badge: string; miniBoss: string }> = {
  '1': { label: "Commission's Rules", flavor: 'The old laws still hold on the air', badge: 'Keeper of the Old Law', miniBoss: 'The Regulator' },
  '2': { label: 'Operating Procedures', flavor: 'Nets, contests, and working the bands', badge: 'Procedure Veteran', miniBoss: 'The Pileup King' },
  '3': { label: 'Radio Wave Propagation', flavor: 'Reading the sky for a path out', badge: 'Sky Reader', miniBoss: 'Static Wraith' },
  '4': { label: 'Amateur Radio Practices', flavor: 'Test gear, receivers, and noise hunting', badge: 'Bench Scavver', miniBoss: 'Rustjaw the Tinker' },
  '5': { label: 'Electrical Principles', flavor: 'Resonance, phase, and the math of power', badge: 'Current Tamer', miniBoss: 'Voltage Hound' },
  '6': { label: 'Circuit Components', flavor: 'Salvaged parts and what they really do', badge: 'Parts Hoarder', miniBoss: 'Junkyard Golem' },
  '7': { label: 'Practical Circuits', flavor: 'Amps, filters, and oscillators from the scrap pile', badge: 'Rig Builder', miniBoss: 'Feedback Loop' },
  '8': { label: 'Signals and Emissions', flavor: 'Modulation, sampling, and the shape of a signal', badge: 'Waveform Whisperer', miniBoss: 'The Jammer' },
  '9': { label: 'Antennas and Feed Lines', flavor: 'Wire in the air is the difference between heard and lost', badge: 'Skywire Rigger', miniBoss: 'Skywire Stalker' },
  '0': { label: 'Safety', flavor: 'RF exposure, towers, and staying alive', badge: 'Still Breathing', miniBoss: 'The Hot Zone' },
}

export const TOPIC_IDS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

/** The digit a sub-element shares with the same topic in every pool. */
export const topicOf = (se: SubelementId): string => se.slice(-1)

export const subelementFor = (pool: PoolId, topic: string): SubelementId => subelementIds(pool).find((se) => topicOf(se) === topic)!

/** Takes a sub-element id or a bare topic digit. */
export function skillInfo(se: SubelementId) {
  return TOPICS[topicOf(se)]
}
