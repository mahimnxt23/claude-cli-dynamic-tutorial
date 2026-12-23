import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { STOCK } from '../rig/presets'
import type { PartId, Rig } from '../rig/types'
import { decodeRig, encodeRig, sanitize } from './share'

interface RigState {
  rig: Rig
  /** Counts changes per part, so views can react to the one that changed. */
  touched: { part: PartId | 'all'; n: number }
  set: <P extends PartId>(part: P, value: Rig[P] | ((now: Rig[P]) => Rig[P])) => void
  load: (rig: Rig) => void
}

const Ctx = createContext<RigState | null>(null)
const KEY = 'tinkerbench:rig'

function initial(): Rig {
  const shared = new URLSearchParams(location.hash.split('?')[1]).get('rig')
  if (shared) {
    history.replaceState(null, '', location.hash.split('?')[0])
    const rig = decodeRig(shared)
    if (rig) return rig
  }
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { return STOCK }
}

export function RigProvider({ children }: { children: ReactNode }) {
  const [rig, setRig] = useState(initial)
  const [touched, setTouched] = useState<RigState['touched']>({ part: 'all', n: 0 })
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(rig)) } catch { /* private mode */ } }, [rig])

  const set = useCallback<RigState['set']>((part, value) => {
    setRig((r) => ({ ...r, [part]: typeof value === 'function' ? (value as (v: unknown) => unknown)(r[part]) : value }))
    setTouched((t) => ({ part, n: t.n + 1 }))
  }, [])
  const load = useCallback((next: Rig) => { setRig(next); setTouched((t) => ({ part: 'all', n: t.n + 1 })) }, [])
  const value = useMemo(() => ({ rig, touched, set, load }), [rig, touched, set, load])
  return <Ctx value={value}>{children}</Ctx>
}

export function useRig(): RigState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useRig needs a RigProvider')
  return v
}
export const shareUrl = (rig: Rig, path: string) => `${location.href.split('#')[0]}#${path}?rig=${encodeRig(rig)}`
