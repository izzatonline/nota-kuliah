/** Remembers, in this browser only, how each quiz went: best score, attempts and the questions still to revise. */
const KEY = 'nota-quiz'

export type Best = { correct: number; total: number; points: number }
export type QuizRecord = { attempts: number; best: Best | null; passed: boolean; wrong: string[]; updatedAt: number }
type Store = Record<string, QuizRecord>

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s && typeof s === 'object' && !Array.isArray(s)) return s
    }
  } catch {}
  return {}
}

function write(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
}

/** `slug/ep5` for an episode quiz, `slug/_series` for the series quiz. */
export const quizKey = (slug: string, ep?: string) => `${slug}/${ep ?? '_series'}`

export const getRecord = (key: string): QuizRecord | null => read()[key] ?? null

/** Saves a finished round. `wrong` holds the question uids to revise; only a better score replaces the best. */
export function saveAttempt(key: string, round: Best & { wrong: string[]; passed: boolean }) {
  const s = read()
  const old = s[key]
  const better = !old?.best || round.correct / round.total > old.best.correct / old.best.total || (round.correct / round.total === old.best.correct / old.best.total && round.points > old.best.points)
  s[key] = {
    attempts: (old?.attempts ?? 0) + 1,
    best: better ? { correct: round.correct, total: round.total, points: round.points } : old.best,
    passed: Boolean(old?.passed) || round.passed,
    wrong: round.wrong,
    updatedAt: Date.now(),
  }
  write(s)
}

/** Episodes of a series whose quiz was passed at least once. */
export function passedCount(slug: string, epIds: string[]) {
  const s = read()
  return epIds.filter((id) => s[quizKey(slug, id)]?.passed).length
}

/** A revision round of only the missed questions: keeps the best score, updates what is still to revise. */
export function saveRevision(key: string, wrong: string[]) {
  const s = read()
  if (!s[key]) return
  s[key] = { ...s[key], wrong, updatedAt: Date.now() }
  write(s)
}

/** Every quiz record, for an export file. */
export const getAllRecords = () => read()

const ratio = (b: Best | null) => (b && b.total ? b.correct / b.total : -1)
const KEY_SHAPE = /^[\w-]+\/[\w-]+$/ // `slug/ep` or `slug/_series`; also keeps out names such as `__proto__`

/** Adds the quiz records of an export file to the ones here: the better score is kept, a pass stays a pass, and the
    questions to revise come from whichever was played later. Returns how many quizzes changed. */
export function mergeRecords(incoming: unknown): number {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return 0
  const s = read()
  let changed = 0
  for (const [k, r] of Object.entries(incoming as Store)) {
    if (!KEY_SHAPE.test(k) || !r || typeof r !== 'object' || typeof r.attempts !== 'number') continue
    const theirBest = r.best && typeof r.best.correct === 'number' && typeof r.best.total === 'number' && typeof r.best.points === 'number' ? { correct: r.best.correct, total: r.best.total, points: r.best.points } : null
    const theirs: QuizRecord = { attempts: r.attempts, best: theirBest, passed: Boolean(r.passed), wrong: Array.isArray(r.wrong) ? r.wrong.filter((w) => typeof w === 'string') : [], updatedAt: Number(r.updatedAt) || 0 }
    const mine = s[k]
    if (!mine) {
      s[k] = theirs
      changed++
      continue
    }
    const theirBetter = ratio(theirs.best) > ratio(mine.best) || (ratio(theirs.best) === ratio(mine.best) && (theirs.best?.points ?? 0) > (mine.best?.points ?? 0))
    const later = theirs.updatedAt > mine.updatedAt ? theirs : mine
    const next: QuizRecord = { attempts: Math.max(mine.attempts, theirs.attempts), best: theirBetter ? theirs.best : mine.best, passed: mine.passed || theirs.passed, wrong: later.wrong, updatedAt: later.updatedAt }
    if (JSON.stringify(next) !== JSON.stringify(mine)) changed++
    s[k] = next
  }
  if (changed) write(s)
  return changed
}

/** A round in progress, kept so that leaving the page mid-quiz does not lose it. Only what is needed to rebuild it:
    the questions by id and the seed their options were shuffled with. Dropped after a day. */
export type SavedRound = { seed: number; uids: string[]; revision: boolean; i: number; tally: unknown; answers: unknown[]; at: number }
const ROUND = 'nota-quiz-round:'
const ROUND_TTL = 24 * 60 * 60 * 1000

export function getRound(storeKey: string): SavedRound | null {
  try {
    const r = JSON.parse(localStorage.getItem(ROUND + storeKey) ?? 'null') as SavedRound | null
    if (r && Array.isArray(r.uids) && Array.isArray(r.answers) && Date.now() - r.at < ROUND_TTL) return r
  } catch {}
  return null
}

export function saveRound(storeKey: string, round: Omit<SavedRound, 'at'>) {
  try {
    localStorage.setItem(ROUND + storeKey, JSON.stringify({ ...round, at: Date.now() }))
  } catch {}
}

export function clearRound(storeKey: string) {
  try {
    localStorage.removeItem(ROUND + storeKey)
  } catch {}
}
