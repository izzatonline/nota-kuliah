import { useEffect, useState } from 'react'

/** Remembers, in this browser only, which episode was opened last and how far each one was played. */
const KEY = 'nota-progress'
/** Far above the number of lectures on the site, so an episode's progress is not dropped while the list still shows it. */
const MAX_EPISODES = 500
const CHANGED = 'nota-progress-changed'

/** `t` is where playback was left, for resuming. `max` is the furthest point reached, which going back does not lower. */
export type Entry = { t: number; updatedAt: number; max?: number }
type Store = { last: { slug: string; ep: string } | null; eps: Record<string, Entry> }

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s && typeof s === 'object') return { last: s.last ?? null, eps: s.eps ?? {} }
    }
  } catch {}
  return { last: null, eps: {} }
}

function write(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
  window.dispatchEvent(new Event(CHANGED))
}

const key = (slug: string, ep: string) => `${slug}/${ep}`

export const getLast = () => read().last
export const getProgress = (slug: string, ep: string): Entry | null => read().eps[key(slug, ep)] ?? null

/** Opening an episode makes it the last visited one, without touching its saved position. */
export function markVisited(slug: string, ep: string) {
  const s = read()
  s.last = { slug, ep }
  write(s)
}

export function saveTime(slug: string, ep: string, t: number) {
  const s = read()
  s.last = { slug, ep }
  const prev = s.eps[key(slug, ep)]
  s.eps[key(slug, ep)] = { t: Math.floor(t), updatedAt: Date.now(), max: Math.max(Math.floor(t), prev?.max ?? prev?.t ?? 0) }
  const keep = Object.entries(s.eps).sort((a, b) => b[1].updatedAt - a[1].updatedAt).slice(0, MAX_EPISODES)
  s.eps = Object.fromEntries(keep)
  write(s)
}

export type ReadState = { state: 'new' } | { state: 'started'; pct: number } | { state: 'done' }

/** How far an episode was played. It counts as finished near the end, since a lecture closes with a doa and goodbyes. */
export function readState(entry: Entry | null | undefined, duration: number | null | undefined): ReadState {
  const far = entry ? (entry.max ?? entry.t) : 0
  if (!duration || far <= 20) return { state: 'new' }
  if (far >= duration * 0.9) return { state: 'done' }
  return { state: 'started', pct: Math.max(1, Math.round((far / duration) * 100)) }
}

/** Every episode's progress under `slug/ep`, kept current while a lecture plays (also from another tab). */
export function useProgress(): Record<string, Entry> {
  const [eps, setEps] = useState(() => read().eps)
  useEffect(() => {
    const on = () => setEps(read().eps)
    window.addEventListener(CHANGED, on)
    window.addEventListener('storage', on)
    return () => {
      window.removeEventListener(CHANGED, on)
      window.removeEventListener('storage', on)
    }
  }, [])
  return eps
}

/** Everything remembered, for an export file. */
export const getAllProgress = () => read()

const KEY_SHAPE = /^[\w-]+\/[\w-]+$/ // `slug/ep`; also keeps out names such as `__proto__`

/** Adds the progress of an export file to what is here. For each episode the later position wins and the furthest point
    reached is kept, so importing never takes progress away. Returns how many episodes changed. */
export function mergeProgress(incoming: unknown): number {
  const inc = incoming as Partial<Store> | null
  if (!inc || typeof inc !== 'object' || !inc.eps || typeof inc.eps !== 'object') return 0
  const s = read()
  const stamp = (st: Partial<Store>) => (st.last && st.eps?.[key(st.last.slug, st.last.ep)]?.updatedAt) || 0
  const theirsIsLater = Boolean(inc.last && typeof inc.last.slug === 'string' && typeof inc.last.ep === 'string') && (!s.last || stamp(inc) > stamp(s))
  let changed = 0
  for (const [k, e] of Object.entries(inc.eps)) {
    if (!KEY_SHAPE.test(k) || !e || typeof e.t !== 'number' || typeof e.updatedAt !== 'number') continue
    const mine = s.eps[k]
    const far = Math.max(e.max ?? e.t, mine ? (mine.max ?? mine.t) : 0)
    const next: Entry = mine && mine.updatedAt >= e.updatedAt ? { ...mine, max: far } : { t: Math.floor(e.t), updatedAt: e.updatedAt, max: far }
    if (!mine || next.t !== mine.t || next.max !== (mine.max ?? mine.t)) changed++
    s.eps[k] = next
  }
  if (theirsIsLater) s.last = { slug: inc.last!.slug, ep: inc.last!.ep }
  if (changed || theirsIsLater) write(s)
  return changed
}
