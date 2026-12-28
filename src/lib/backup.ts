import { getAllProgress, mergeProgress } from '@/lib/progress'
import { getAllRecords, mergeRecords } from '@/lib/quiz-progress'
import { getSaved, mergeSaved } from '@/lib/saved'

/** One file with what this browser remembers about its reader: the stars, how far each lecture was played and the quiz
    scores. It is how someone moves from a phone to a laptop without an account; nothing is sent anywhere. Settings such
    as the theme and the language stay with the device. */
const APP = 'nota-kuliah'
const VERSION = 1
/** Far above a real file (a few hundred episodes is some tens of kilobytes), so a wrong file is refused before it is read. */
export const MAX_BACKUP_BYTES = 2_000_000

export const makeBackup = () => JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), saved: getSaved(), progress: getAllProgress(), quiz: getAllRecords() })

/** Hands the file to the browser to save, named with today's date. */
export function downloadBackup() {
  const url = URL.createObjectURL(new Blob([makeBackup()], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `nota-kuliah-${new Date().toISOString().slice(0, 10)}.json`
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export type Restored = { saved: number; episodes: number; quizzes: number }

/** Merges an export file into this browser: it only adds and updates, and never removes what is here. Null when the text
    is not one of our files. */
export function restoreBackup(text: string): Restored | null {
  let file: any
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (!file || typeof file !== 'object' || file.app !== APP || typeof file.version !== 'number' || file.version > VERSION) return null
  return { saved: mergeSaved(file.saved), episodes: mergeProgress(file.progress), quizzes: mergeRecords(file.quiz) }
}
