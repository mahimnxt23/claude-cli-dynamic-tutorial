import { describe, expect, test } from 'vitest'
import { MISSIONS } from '../src/bench/missions'
import { BEATS, STOPS, clockAt, minutes } from '../src/journey/story'
import { looseFiles } from '../src/rig/files'
import { PARTS } from '../src/rig/catalog'
import { STOCK } from '../src/rig/presets'
import type { PartId, Rig, TaskId } from '../src/rig/types'
import { createSession } from '../src/sim/session'
import { cleanProgress } from '../src/state/progress'
import { sanitize } from '../src/state/share'

function run(rig: Rig, task: TaskId) {
  const { stats, events } = createSession(rig, task)
  const traced: PartId[] = []
  let step = events.next('')
  while (!step.done) {
    if (step.value.k === 'trace') traced.push(step.value.part)
    step = events.next(step.value.k === 'ask' ? step.value.ask.options[0]!.id : '')
  }
  return { task, done: true, stats, traced }
}

describe('missions', () => {
  test.each(PARTS.map((p) => p.id))('%s: a stock setup fails it, "Show me" solves it', (id) => {
    const m = MISSIONS[id]
    expect(m.solved(STOCK, run(STOCK, m.task))).toBe(false)
    const rig = m.show(STOCK)
    expect(m.solved(rig, run(rig, m.task))).toBe(true)
  })
})

describe('the night', () => {
  test('visits every part once, in catalog order', () => expect(STOPS.map((s) => s.part)).toEqual(PARTS.map((p) => p.id)))
  test('the clock only moves forward', () => {
    const t = BEATS.map((b) => minutes(b.clock))
    expect(t).toEqual([...t].sort((a, b) => a - b))
    for (const b of BEATS) expect(clockAt(minutes(b.clock))).toBe(b.clock)
  })
  test('every choice gives a setup that survives saving and exports', () => {
    for (const s of STOPS) for (const c of s.choices) {
      const rig = { ...STOCK, [s.part]: c.value(STOCK[s.part], STOCK) } as Rig
      expect(sanitize(JSON.parse(JSON.stringify(rig)))).toEqual(rig)
      expect(() => looseFiles(rig)).not.toThrow()
    }
  })
  test('each stop offers one choice that changes a stock setup', () => {
    for (const s of STOPS) expect(s.choices.some((c) => JSON.stringify(c.value(STOCK[s.part], STOCK)) !== JSON.stringify(STOCK[s.part]))).toBe(true)
  })
  test('damaged progress is ignored', () => {
    expect(cleanProgress('x')).toEqual({ picks: {}, solved: [], toured: false })
    expect(cleanProgress({ picks: { theme: 'moss', nope: 'x', mode: 4 }, solved: ['hooks', 'nope'], toured: 1 })).toEqual({ picks: { theme: 'moss' }, solved: ['hooks'], toured: false })
  })
})
