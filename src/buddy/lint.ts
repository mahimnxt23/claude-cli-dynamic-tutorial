/** Where Lint should be and what Lint feels. Any page can set this; the moth reads it on every frame. */
export type Mood = 'calm' | 'cheer' | 'shock' | 'sleep'
type Spot = () => { x: number; y: number } | null
const listeners = new Set<() => void>()
export const lint = {
  spot: (() => null) as Spot,
  words: '',
  mood: 'calm' as Mood,
  until: 0,
}
const tell = () => listeners.forEach((f) => f())
export const onLint = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
export const perch = (spot: Spot) => { lint.spot = spot; return () => { if (lint.spot === spot) lint.spot = () => null } }
export const say = (words: string, mood: Mood = 'calm', ms = 5200) => { lint.words = words; lint.mood = mood; lint.until = performance.now() + ms; tell() }
/** Sits on the top edge of an element, a fraction of the way along it. */
export const onTopOf = (selector: string, along = 0.85): Spot => () => {
  const r = document.querySelector(selector)?.getBoundingClientRect()
  return r && r.width ? { x: r.left + r.width * along, y: Math.max(76, r.top) } : null
}
