import { describe, expect, test } from 'vitest'
import { MODES, STYLES } from '../src/rig/catalog'
import { BUILDS, STOCK } from '../src/rig/presets'
import type { Rig, TaskId } from '../src/rig/types'
import type { Ask, SimEvent } from '../src/sim/events'
import { createSession } from '../src/sim/session'

const TASKS: TaskId[] = ['fix', 'ship', 'review', 'probe']
type Choose = (a: Ask) => string
const first: Choose = (a) => a.options[0]!.id
const last: Choose = (a) => a.options.at(-1)!.id

function play(rig: Rig, task: TaskId, choose: Choose = first) {
  const { stats, events } = createSession(rig, task)
  const seen: SimEvent[] = []
  let step = events.next('')
  while (!step.done) {
    seen.push(step.value)
    if (seen.length > 300) throw new Error('session does not end')
    step = events.next(step.value.k === 'ask' ? choose(step.value.ask) : '')
  }
  return { stats, seen, text: JSON.stringify(seen) }
}

describe('sessions', () => {
  test('every task ends, for every mode, style and way of answering', () => {
    for (const task of TASKS) for (const m of MODES) for (const s of STYLES) for (const choose of [first, last]) {
      const { seen, stats, text } = play({ ...STOCK, mode: m.id, style: s.id }, task, choose)
      expect(seen.at(-1)).toEqual({ k: 'done' })
      expect(stats.context).toBeLessThan(100)
      expect(text).not.toMatch(/undefined|NaN/)
    }
  })
  test('every build ends on every task', () => {
    for (const b of BUILDS) for (const t of TASKS) expect(play(b.rig, t).seen.at(-1)).toEqual({ k: 'done' })
  })
  test("don't ask never asks, and bypass never asks to run a command", () => {
    for (const t of TASKS) expect(play({ ...STOCK, mode: 'dontAsk' }, t).stats.asked).toBe(0)
    expect(play({ ...STOCK, mode: 'bypassPermissions' }, 'ship').stats.asked).toBe(0)
  })
  test('auto asks less than manual, and stops the force push', () => {
    const manual = play(STOCK, 'ship'), auto = play({ ...STOCK, mode: 'auto' }, 'ship')
    expect(auto.stats.asked).toBeLessThan(manual.stats.asked)
    expect(auto.text).toContain('Blocked by auto mode: force push')
    expect(auto.text).toContain('the branch is not pushed')
  })
  test('"do not ask again" holds for the rest of the session', () => {
    const again: Choose = (a) => (a.options.find((o) => o.id === 'again') ?? a.options[0]!).id
    expect(play(STOCK, 'ship', again).stats.asked).toBeLessThan(play(STOCK, 'ship').stats.asked)
  })
  test('hooks change what happens', () => {
    expect(play({ ...STOCK, hooks: ['gate'] }, 'fix').text).toContain('src/mail/reminder.ts')
    expect(play(STOCK, 'fix').text).not.toContain('src/mail/reminder.ts')
    expect(play({ ...STOCK, hooks: ['format'] }, 'fix').seen.some((e) => e.k === 'patch')).toBe(true)
    expect(play({ ...STOCK, mode: 'bypassPermissions', hooks: ['guard'] }, 'ship').text).toContain('dist is still there')
  })
  test('memory, credit and agents change what happens', () => {
    expect(play({ ...STOCK, memory: ['pnpm'] }, 'fix').text).not.toContain('"npm test')
    expect(play({ ...STOCK, credit: { mode: 'off', text: '' } }, 'ship').text).not.toContain('Co-Authored-By')
    const solo = play(STOCK, 'review').stats.context
    expect(play({ ...STOCK, agents: { on: ['reviewer', 'tester'], model: 'haiku', worktree: false } }, 'review').stats.context).toBeLessThan(solo - 20)
  })
  test('plan mode changes nothing on disk until the plan is approved', () => {
    for (const t of ['fix', 'ship', 'probe'] as const)
      expect(play({ ...STOCK, mode: 'plan' }, t, last).seen.some((e) => e.k === 'diff')).toBe(false)
  })
  test('a deny rule keeps the key out of the conversation', () => {
    expect(play(STOCK, 'probe').text).toContain('sk_staging')
    expect(play({ ...STOCK, rules: { allow: [], ask: [], deny: ['Read(./.env)'] } }, 'probe').text).not.toContain('sk_staging')
  })
})
