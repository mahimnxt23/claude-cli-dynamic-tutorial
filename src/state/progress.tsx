import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PARTS } from '../rig/catalog'
import type { PartId } from '../rig/types'

/** What the visitor has done so far: story choices made, bench missions solved, tour seen. */
interface Saved { picks: Partial<Record<PartId, string>>; solved: PartId[]; toured: boolean }
interface Progress extends Saved {
  pick: (part: PartId, choice: string) => void
  solve: (part: PartId) => void
  tour: () => void
  restart: () => void
}
const KEY = 'tinkerbench:progress'
const EMPTY: Saved = { picks: {}, solved: [], toured: false }
const Ctx = createContext<Progress | null>(null)

export function cleanProgress(v: unknown): Saved {
  const i = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const picks = (typeof i.picks === 'object' && i.picks !== null ? i.picks : {}) as Record<string, unknown>
  return {
    picks: Object.fromEntries(PARTS.filter((p) => typeof picks[p.id] === 'string').map((p) => [p.id, picks[p.id]])) as Saved['picks'],
    solved: Array.isArray(i.solved) ? PARTS.map((p) => p.id).filter((id) => (i.solved as unknown[]).includes(id)) : [],
    toured: i.toured === true,
  }
}
const read = () => { try { return cleanProgress(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { return EMPTY } }

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(read)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* private mode */ } }, [saved])
  const pick = useCallback((part: PartId, choice: string) => setSaved((s) => ({ ...s, picks: { ...s.picks, [part]: choice } })), [])
  const solve = useCallback((part: PartId) => setSaved((s) => (s.solved.includes(part) ? s : { ...s, solved: [...s.solved, part] })), [])
  const tour = useCallback(() => setSaved((s) => ({ ...s, toured: true })), [])
  const restart = useCallback(() => setSaved((s) => ({ ...s, picks: {} })), [])
  const value = useMemo(() => ({ ...saved, pick, solve, tour, restart }), [saved, pick, solve, tour, restart])
  return <Ctx value={value}>{children}</Ctx>
}
export function useProgress(): Progress {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProgress needs a ProgressProvider')
  return v
}
