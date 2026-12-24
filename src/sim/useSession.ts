import { useCallback, useEffect, useRef, useState } from 'react'
import type { Rig, TaskId } from '../rig/types'
import type { Ask, SimEvent, Stats } from './events'
import { createSession } from './session'

export type Local = { k: 'local'; text: string }
export interface Item { id: number; ev: SimEvent | Local; pending?: boolean; answer?: string }
export type Trace = Extract<SimEvent, { k: 'trace' }> & { id: number }
export type Speed = 1 | 2 | 0
export type Status = 'idle' | 'typing' | 'busy' | 'asking' | 'done'

export const EMPTY: Stats = { mode: 'default', context: 9, cost: 0, seconds: 0, tools: 0, asked: 0, blocked: 0, added: 0, removed: 0 }

const HOLD: Partial<Record<SimEvent['k'], (e: never) => number>> = {
  user: () => 350,
  think: (e: Extract<SimEvent, { k: 'think' }>) => e.ms,
  say: (e: Extract<SimEvent, { k: 'say' }>) => 350 + e.text.length * 9,
  insight: () => 1100,
  tool: (e: Extract<SimEvent, { k: 'tool' }>) => e.ms,
  diff: () => 750,
  patch: () => 900,
  agents: (e: Extract<SimEvent, { k: 'agents' }>) => Math.max(...e.rows.map((r) => r.ms)) + 500,
}

/** Plays a simulated session in real time and hands the visitor its questions. */
export function useSession(rig: Rig, speed: Speed) {
  const [items, setItems] = useState<Item[]>([])
  const [trace, setTrace] = useState<Trace[]>([])
  const [stats, setStats] = useState<Stats>({ ...EMPTY, mode: rig.mode })
  const [last, setLast] = useState<Stats | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [draft, setDraft] = useState('')
  const [paused, setPaused] = useState(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [ran, setRan] = useState<{ rig: Rig; task: TaskId } | null>(null)
  const run = useRef(0)
  const ids = useRef(0)
  const reply = useRef<((id: string) => void) | null>(null)
  const live = useRef({ rig, speed, paused, finished: null as Stats | null })
  live.current.rig = rig
  live.current.speed = speed
  live.current.paused = paused

  const wait = useCallback(async (ms: number, token: number) => {
    let left = ms
    while (left > 0 && token === run.current && live.current.speed !== 0) {
      await new Promise((r) => setTimeout(r, Math.min(40, left)))
      if (!live.current.paused) left -= 40 * live.current.speed
    }
    return token === run.current
  }, [])

  const play = useCallback(async (task: TaskId, prompt?: string) => {
    const token = ++run.current
    const { stats: s, events } = createSession(live.current.rig, task, prompt)
    setLast(live.current.finished)
    setRan({ rig: live.current.rig, task })
    setItems([]); setTrace([]); setAsk(null); setPaused(false); setStats({ ...s })
    reply.current = null
    let answer = ''
    for (;;) {
      const { value: ev, done } = events.next(answer)
      answer = ''
      if (done || !ev) break
      if (ev.k === 'user') {
        setStatus('typing')
        for (let i = 1; i <= ev.text.length; i += 2) {
          if (!(await wait(22, token))) return
          setDraft(ev.text.slice(0, i + 1))
        }
        if (!(await wait(260, token))) return
        setDraft('')
      }
      if (token !== run.current) return
      if (ev.k === 'done') break
      setStats({ ...s })
      if (ev.k === 'trace') { const id = ids.current++; setTrace((t) => [...t, { ...ev, id }]); continue }
      if (ev.k === 'mode') continue
      if (ev.k === 'patch') {
        setItems((xs) => xs.map((x) => (x.ev.k === 'diff' && x.ev.id === ev.id ? { ...x, ev: { ...x.ev, lines: ev.lines }, answer: 'patched' } : x)))
        if (!(await wait(900, token))) return
        continue
      }
      if (ev.k === 'ask') {
        setAsk(ev.ask); setStatus('asking')
        answer = await new Promise<string>((r) => { reply.current = r })
        if (token !== run.current) return
        setAsk(null); setStatus('busy')
        if (ev.ask.kind === 'question' || ev.ask.kind === 'human' || ev.ask.kind === 'plan') {
          const id = ids.current++
          setItems((xs) => [...xs, { id, ev, answer }])
        }
        continue
      }
      setStatus('busy')
      const id = ids.current++
      setItems((xs) => [...xs, { id, ev, pending: ev.k === 'tool' || ev.k === 'agents' }])
      if (!(await wait((HOLD[ev.k] as ((e: SimEvent) => number) | undefined)?.(ev) ?? 0, token))) return
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, pending: false } : x)))
    }
    if (token !== run.current) return
    setStats({ ...s })
    live.current.finished = { ...s }
    setStatus('done')
  }, [wait])

  useEffect(() => () => { run.current++ }, [])

  const answerWith = useCallback((id: string) => { reply.current?.(id); reply.current = null }, [])
  const note = useCallback((text: string) => { const id = ids.current++; setItems((xs) => [...xs, { id, ev: { k: 'local', text } }]) }, [])
  const clear = useCallback(() => {
    run.current++
    setItems([]); setTrace([]); setAsk(null); setDraft(''); setStatus('idle'); setStats({ ...EMPTY, mode: live.current.rig.mode })
  }, [])
  return { items, trace, stats, last, ran, status, ask, draft, setDraft, paused, setPaused, play, answer: answerWith, note, clear }
}
export type SessionView = ReturnType<typeof useSession>
