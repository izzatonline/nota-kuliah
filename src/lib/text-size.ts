import { useSyncExternalStore } from 'react'

/** How large the whole interface is drawn, for readers who want bigger text. Kept in this browser only. */
export const TEXT_SIZES = ['normal', 'large', 'larger'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

const KEY = 'nota-text'
/** Every size in the app is in `rem`, so the root font size scales the notes, the Arabic and the buttons together. */
const PERCENT: Record<TextSize, string> = { normal: '', large: '112.5%', larger: '125%' }
const listeners = new Set<() => void>()

function read(): TextSize {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'large' || v === 'larger') return v
  } catch {}
  return 'normal'
}

let current: TextSize = read()
const apply = () => {
  document.documentElement.style.fontSize = PERCENT[current]
}
apply() // on import, before the first paint, so the page does not jump

export function setTextSize(size: TextSize) {
  current = size
  try {
    if (size === 'normal') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, size)
  } catch {}
  apply()
  listeners.forEach((l) => l())
}

/** The size after this one, going round: normal, large, larger, normal. */
export const nextTextSize = (size: TextSize): TextSize => TEXT_SIZES[(TEXT_SIZES.indexOf(size) + 1) % TEXT_SIZES.length]

export function useTextSize(): TextSize {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}
