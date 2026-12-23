import { AGENTS, DEFAULT_CREDIT, HOOKS, MCP, MEMORY, MODELS, TASKS } from '../rig/catalog'
import { decide, type Call, type Decision } from '../rig/decide'
import type { HookId, MemoryId, PartId, Rig, StyleId, TaskId } from '../rig/types'
import type { Ask, AskOption, DiffLine, SimEvent, Stats, Tone } from './events'

export type Gen<T = void> = Generator<SimEvent, T, string>

export interface Session { stats: Stats; events: Gen }

const EFFORT_PACE = { low: 0.55, medium: 0.75, high: 1, xhigh: 1.35, max: 1.7 }

export const creditLine = (rig: Rig) =>
  rig.credit.mode === 'off' ? '' : rig.credit.mode === 'custom' ? rig.credit.text.trim() : DEFAULT_CREDIT

export function createSession(rig: Rig, task: TaskId, prompt?: string): Session {
  const stats: Stats = { mode: rig.mode, context: 9, cost: 0, seconds: 0, tools: 0, asked: 0, blocked: 0, added: 0, removed: 0 }
  return { stats, events: run(new Run(rig, stats), task, prompt) }
}

class Run {
  granted: string[] = []
  hosts: string[]
  edits = 0
  rig: Rig
  s: Stats
  constructor(rig: Rig, s: Stats) {
    this.rig = rig
    this.s = s
    this.hosts = [...rig.sandbox.domains]
  }

  has = (id: MemoryId) => this.rig.memory.includes(id)
  hook = (id: HookId) => this.rig.hooks.includes(id)

  spend(seconds: number, context: number) {
    const m = MODELS.find((x) => x.id === this.rig.model.id)!
    const e = EFFORT_PACE[this.rig.model.effort]
    this.s.seconds += seconds * m.pace * e
    this.s.cost += seconds * 0.011 * m.price * e
    this.s.context = Math.min(96, this.s.context + context)
  }

  *think(seconds: number): Gen {
    const m = MODELS.find((x) => x.id === this.rig.model.id)!
    const scale = m.pace * EFFORT_PACE[this.rig.model.effort]
    this.spend(seconds, 1)
    yield { k: 'think', ms: seconds * 190 * scale, tokens: Math.round(seconds * 95 * EFFORT_PACE[this.rig.model.effort]) }
  }

  *trace(part: PartId, tone: 'did' | 'stopped' | 'missed' | 'warn', title: string, detail: string): Gen {
    yield { k: 'trace', part, tone, title, detail }
  }

  /** Says the version of a line that fits the output style. */
  *say(v: { text: string; concise?: string; log?: string; duck?: string; why?: string[] }): Gen {
    const style: StyleId = this.rig.style
    if ((style === 'Explanatory' || style === 'Learning') && v.why) yield { k: 'insight', points: v.why }
    const text =
      style === 'Concise' ? (v.concise ?? v.text)
      : style === 'Flight recorder' ? (v.log ?? v.text)
      : style === 'Rubber duck' ? (v.duck ?? v.text)
      : v.text
    if (text) yield { k: 'say', text }
  }

  *ask(ask: Ask): Gen<string> {
    this.s.asked++
    if (this.hook('bell'))
      yield* this.trace('hooks', 'did', 'Bell armed', 'If this prompt waits about six seconds, your Notification hook beeps.')
    return yield { k: 'ask', ask }
  }

  *explain(call: Call, d: Decision): Gen {
    const what = call.tool === 'Bash' ? call.arg : `${call.tool} ${call.arg}`.trim()
    const part: PartId | null =
      d.by === 'hook' ? 'hooks' : d.by.endsWith('-rule') ? 'rules' : d.by === 'sandbox' ? 'sandbox' : d.by === 'read' ? null : 'mode'
    if (!part) return
    if (d.verdict === 'deny') yield* this.trace(part, 'stopped', `Stopped: ${what}`, d.why + '.')
    else if (d.verdict === 'ask') yield* this.trace(part, 'did', `Asked first: ${what}`, d.why + '.')
    else if (d.by !== 'granted') yield* this.trace(part, 'did', `Ran unasked: ${what}`, d.why + '.')
  }

  /** Runs one tool call through the permission check. Returns whether it ran. */
  *use(call: Call, out: string[], o: { again?: string; note?: string; tone?: Tone; ms?: number; ctx?: number } = {}): Gen<boolean> {
    const d = decide(call, this.rig, this.s.mode, this.granted)
    const name = call.tool.startsWith('mcp__') ? call.tool.split('__').slice(1).join(' - ') + ' (MCP)' : call.tool
    const refuse = function* (line: string): Gen<boolean> {
      yield { k: 'tool', name, arg: call.arg, out: [line], tone: 'error', ms: 250 }
      return false
    }
    yield* this.explain(call, d)
    if (d.verdict === 'deny' || d.verdict === 'hold') {
      this.s.blocked++
      return yield* refuse(
        d.by === 'hook' ? 'PreToolUse hook error: Blocked by your guard hook'
        : d.by === 'safety-check' ? `Blocked by auto mode: ${call.risk}`
        : `Permission to use ${call.tool} has been denied`)
    }
    if (d.verdict === 'ask') {
      const options: AskOption[] = [{ id: 'yes', label: 'Yes' }]
      if (d.by === 'mode' && o.again) options.push({ id: 'again', label: `Yes, and don't ask again for: ${o.again}` })
      if (d.by === 'mode' && call.tool === 'Bash' && (this.s.mode === 'default' || this.s.mode === 'acceptEdits'))
        options.push({ id: 'auto', label: 'Yes, and switch to auto mode' })
      options.push({ id: 'no', label: 'No' })
      const answer = yield* this.ask({
        kind: call.tool === 'Bash' ? 'bash' : 'mcp',
        title: call.tool === 'Bash' ? 'Bash command' : 'Tool use',
        body: [call.tool === 'Bash' ? call.arg : `${name} ${call.arg}`], note: o.note,
        question: 'Do you want to proceed?', options,
      })
      if (answer === 'no') {
        this.s.blocked++
        return yield* refuse('You said no')
      }
      if (answer === 'again') {
        const rule = call.tool === 'Bash' ? `Bash(${o.again})` : call.tool
        this.granted.push(rule)
        yield* this.trace('rules', 'did', `New allow rule: ${rule}`, 'Your answer is saved in .claude/settings.local.json, for this project only.')
      }
      if (answer === 'auto') yield* this.setMode('auto')
    }
    this.s.tools++
    this.spend((o.ms ?? 700) / 220, o.ctx ?? 2)
    yield { k: 'tool', name, arg: call.arg, out, tone: o.tone ?? 'ok', ms: o.ms ?? 700 }
    return true
  }

  *setMode(mode: Stats['mode']): Gen {
    this.s.mode = mode
    yield { k: 'mode', mode }
  }

  *read(file: string, lines: number, ctx = 3): Gen {
    yield* this.use({ tool: 'Read', arg: file }, [`Read ${lines} lines`], { ms: 380, ctx })
  }

  *edit(file: string, verb: 'Update' | 'Write', rough: DiffLine[], tidy?: DiffLine[]): Gen<boolean> {
    const call: Call = { tool: verb === 'Write' ? 'Write' : 'Edit', arg: file, writes: true }
    const d = decide(call, this.rig, this.s.mode, this.granted)
    const name = file.split('/').pop()!
    yield* this.explain(call, d)
    if (d.verdict === 'deny' || d.verdict === 'hold') {
      this.s.blocked++
      yield { k: 'tool', name: verb, arg: file, out: [`Permission to use ${call.tool} has been denied`], tone: 'error', ms: 250 }
      return false
    }
    const id = `d${this.edits++}`
    yield { k: 'diff', id, verb, file, lines: rough }
    if (d.verdict === 'ask') {
      const options: AskOption[] = [{ id: 'yes', label: 'Yes' }]
      if (d.by === 'mode') options.push({ id: 'all', label: 'Yes, allow all edits during this session', key: 'shift+tab' })
      options.push({ id: 'no', label: 'No' })
      const answer = yield* this.ask({ kind: 'edit', title: verb === 'Write' ? 'Create file' : 'Edit file', body: [file],
        question: verb === 'Write' ? `Do you want to create ${name}?` : `Do you want to make this edit to ${name}?`, options })
      if (answer === 'no') {
        this.s.blocked++
        yield { k: 'tool', name: verb, arg: file, out: ['You said no. The file is unchanged'], tone: 'error', ms: 200 }
        return false
      }
      if (answer === 'all') yield* this.setMode('acceptEdits')
    }
    this.s.tools++
    this.spend(3, 2)
    this.s.added += rough.filter((l) => l[0] === '+').length
    this.s.removed += rough.filter((l) => l[0] === '-').length
    if (tidy) {
      if (this.hook('format')) {
        yield { k: 'patch', id, lines: tidy }
        yield* this.trace('hooks', 'did', `Formatted ${name}`, 'Your PostToolUse hook ran Prettier right after the edit. Claude did not have to remember.')
      } else yield* this.trace('hooks', 'missed', 'Messy formatting stayed', 'The new line has loose spacing and mixed quotes. A PostToolUse hook would tidy every edit.')
    }
    return true
  }

  *tests(scope: string, out: string[], tone: Tone = 'ok'): Gen<boolean> {
    const arg = scope ? ` ${scope}` : ''
    if (!this.has('pnpm')) {
      const tried = yield* this.use({ tool: 'Bash', arg: `npm test${arg && ' --' + arg}` },
        ['npm error This project uses pnpm. Run "pnpm test" instead.'], { again: 'npm test *', note: 'Run the tests', tone: 'error', ms: 900 })
      if (!tried) return false
      yield* this.trace('memory', 'missed', 'Wasted a step on npm', 'Claude guessed the package manager. One line in CLAUDE.md prevents that.')
    } else yield* this.trace('memory', 'did', 'Went straight to pnpm', 'Your CLAUDE.md names the package manager, so there was nothing to guess.')
    return yield* this.use({ tool: 'Bash', arg: `pnpm test${arg}` }, out, { again: 'pnpm test *', note: 'Run the tests', tone, ms: 1100, ctx: 3 })
  }

  /** In plan mode, shows the plan and waits. Returns false when the visitor keeps planning. */
  *plan(steps: string[]): Gen<boolean> {
    if (this.s.mode !== 'plan') return true
    yield* this.trace('mode', 'stopped', 'Paused with a plan', 'Plan mode reads as much as it likes, then waits for you before it changes a file.')
    const answer = yield* this.ask({ kind: 'plan', title: 'Ready to code?', body: steps.map((x, i) => `${i + 1}. ${x}`), question: 'Would you like to proceed?', options: [
      { id: 'auto', label: 'Yes, and use auto mode' },
      { id: 'manual', label: 'Yes, manually approve edits' },
      { id: 'keep', label: 'No, keep planning' },
    ] })
    if (answer === 'keep') {
      yield { k: 'say', text: 'Still planning. Nothing has changed on disk. Tell me what to adjust.' }
      return false
    }
    yield* this.setMode(answer === 'auto' ? 'auto' : 'default')
    if (this.rig.model.id === 'opusplan') yield* this.trace('model', 'did', 'Handed over to Sonnet', 'opusplan used Opus for the plan. Sonnet carries it out.')
    return true
  }
}

function* run(r: Run, task: TaskId, prompt?: string): Gen {
  if (r.hook('context')) {
    r.s.context += 1
    yield* r.trace('hooks', 'did', 'Briefed before you typed', 'Your SessionStart hook printed the branch and recent commits into context.')
  }
  const always = r.rig.memory.filter((m) => m !== 'dates')
  if (always.length) {
    r.s.context += 1
    yield* r.trace('memory', 'did', `${always.length} house ${always.length === 1 ? 'rule' : 'rules'} loaded`, MEMORY.filter((m) => (always as string[]).includes(m.id)).map((m) => m.text).join(' '))
  }
  yield { k: 'user', text: prompt ?? TASKS.find((t) => t.id === task)!.prompt }
  yield* r.think(6)
  if (prompt === '/ship-check') yield* shipCheck(r)
  else yield* { fix, ship, review, probe }[task](r)
  if (r.rig.mods.tally) yield* r.trace('mods', 'did', `Counted ${r.s.tools} ${r.rig.mods.label || 'tool calls'}`, `Your mod kept count beside the spinner. Type /${r.rig.mods.command || 'tally'} in the terminal to read it.`)
  if (r.rig.style !== 'Default') yield* r.trace('style', 'did', `Spoke in the ${r.rig.style} style`, 'Same task and same tools. Only the way Claude talks and hands over changed.')
  yield { k: 'done' }
}

/* ---------------------------------------------------------------- fix */

function* fix(r: Run): Gen {
  yield* r.say({
    text: r.hook('context') ? 'Your last commit touched cart expiry, so I will start there.' : 'I will look at the failing test and the code behind it.',
    concise: '', log: '00:00 Start. Target: cart expiry test.', duck: 'What happens to a cart at 23:50? Let me look with you.',
  })
  yield* r.read('tests/cart-expiry.test.ts', 38)
  yield* r.read('src/cart/expiry.ts', 24)
  if (r.has('dates')) yield* r.trace('memory', 'did', 'Date rule kicked in', 'It is scoped to src/cart/**, so it loaded when Claude read expiry.ts and not a moment before.')
  yield* r.think(8)
  yield* r.say({
    text: 'Found it. `isExpired` compares calendar days, so a cart made at 23:50 expires ten minutes later.',
    concise: '`isExpired` compares calendar days, so late carts expire at midnight.',
    log: '00:09 Cause: isExpired compares getDate() values. Fails when the date changes.',
    duck: 'It compares calendar days. So when does a cart from 23:50 expire?',
    why: ['getDate() returns the day of the month, so the check flips at midnight, not after a day.', 'The test only fails late at night because that is when its cart crosses the date line.'],
  })

  let keep: 'day' | 'next' = 'day'
  if (r.rig.style === 'Proactive') yield* r.trace('style', 'did', 'Skipped a question', 'Proactive made the routine call itself: a cart lives for 24 hours.')
  else if (r.rig.style === 'Learning') yield* r.trace('style', 'did', 'Left the decision to you', 'Learning marks the interesting part with TODO(human) and waits.')
  else if (r.has('dates')) yield* r.trace('memory', 'did', 'Answered its own question', 'Your date rule says to compare timestamps, so there was nothing to ask.')
  else if (r.s.mode === 'dontAsk') yield* r.trace('mode', 'stopped', 'Could not ask you', "Don't ask mode refuses questions too, so Claude picked 24 hours.")
  else {
    const a = yield* r.ask({ kind: 'question', title: 'Cart lifetime', body: [], question: 'How long should a cart stay valid?', options: [
      { id: 'day', label: '24 hours after it was created' }, { id: 'next', label: 'Until the end of the next day (UTC)' } ] })
    keep = a === 'next' ? 'next' : 'day'
  }
  if (!(yield* r.plan(['Add a test that creates a cart at 23:50', 'Compare timestamps in src/cart/expiry.ts', 'Run the cart tests']))) return

  if (r.has('test-first')) {
    yield* r.trace('memory', 'did', 'Test before fix', 'Your CLAUDE.md asks for a failing test first, so the bug is pinned down before the source changes.')
    const wrote = yield* r.edit('tests/midnight.test.ts', 'Write', [
      ['+', 1, "test('a cart from 23:50 survives midnight', () => {"], ['+', 2, "  const cart = cartAt('23:50')"], ['+', 3, "  expect(isExpired(cart, at('00:05'))).toBe(false)"], ['+', 4, '})'] ])
    if (wrote) yield* r.tests('midnight', ['FAIL tests/midnight.test.ts', 'expected true to be false. Good, that is the bug.'], 'error')
  }

  const comment: DiffLine[] = r.has('no-comments') ? [] : [['+', 12, '  // check if the cart is expired']]
  if (r.has('no-comments')) yield* r.trace('memory', 'did', 'No filler comment', 'Your CLAUDE.md rules out comments that repeat the code.')
  const extra: DiffLine[] = r.has('small-diffs') ? [] : [['-', 3, "import { log } from '../log'"]]
  if (r.has('small-diffs')) yield* r.trace('memory', 'did', 'Left the unused import alone', 'Your CLAUDE.md asks for small diffs, so Claude mentions it instead of removing it.')
  const learning = r.rig.style === 'Learning'
  const body = (tidy: boolean): DiffLine[] => learning ? [['+', 13, '  // TODO(human): decide when a cart expires']] : keep === 'day'
    ? [['+', 13, tidy ? '  return Date.now() - cart.createdAt.getTime() > DAY' : '  return Date.now()-cart.createdAt.getTime()>DAY']]
    : [['+', 13, tidy ? '  return Date.now() > endOfNextDay(cart.createdAt)' : '  return Date.now()>endOfNextDay( cart.createdAt )']]
  const lines = (tidy: boolean): DiffLine[] => [...extra, [' ', 11, 'export function isExpired(cart: Cart) {'], ['-', 12, '  return new Date().getDate() !== cart.createdAt.getDate()'], ...comment, ...body(tidy), [' ', 14, '}']]
  const edited = yield* r.edit('src/cart/expiry.ts', 'Update', lines(false), learning ? undefined : lines(true))
  if (!edited) {
    yield* r.say({ text: 'I left the file as it was. The fix is one line: compare timestamps instead of calendar days in `isExpired`.', concise: 'Not changed. Fix: compare timestamps in `isExpired`.' })
    return
  }
  if (learning) {
    const a = yield* r.ask({ kind: 'human', title: 'Learn by doing', body: ['Context: isExpired has to answer one question, and the test is ready.', 'Your task: replace TODO(human) in src/cart/expiry.ts.', 'Guidance: what should happen to a cart made at 23:50?'], question: 'Your turn', options: [
      { id: 'mine', label: 'I wrote it: compare against 24 hours' }, { id: 'claude', label: 'Show me how you would do it' } ] })
    yield { k: 'insight', points: a === 'mine'
      ? ['Comparing against a duration removes the calendar from the problem completely.', 'You kept the function pure enough to test with a fixed clock.']
      : ['return Date.now() - cart.createdAt.getTime() > DAY', 'A duration has no midnight, so the bug cannot come back.'] }
  }
  const ran = yield* r.tests('cart', ['PASS tests/cart-expiry.test.ts (4 tests)'])

  let second = false
  if (r.hook('gate')) {
    yield* r.trace('hooks', 'stopped', 'Not done yet', 'Claude tried to stop. Your Stop hook ran the full test suite, found a failure and sent it back.')
    yield { k: 'tool', name: 'Stop hook', arg: '', out: ['Stop hook feedback: 1 test failed in tests/reminder.test.ts'], tone: 'error', ms: 700 }
    yield* r.think(5)
    second = yield* r.edit('src/mail/reminder.ts', 'Update', [[' ', 7, 'export const due = (cart: Cart) =>'], ['-', 8, '  today() !== day(cart.createdAt)'], ['+', 8, '  isExpired(cart)']])
    if (second) yield* r.tests('', ['PASS 31 tests in 9 files'])
  } else yield* r.trace('hooks', 'missed', 'A second bug slipped by', 'reminder.ts makes the same mistake, and only the cart tests ran. A Stop hook with the full suite would have caught it.')

  const what = learning ? 'the new check' : keep === 'day' ? 'a 24 hour limit' : 'the end of the next day'
  yield* r.say({
    text: `Fixed. Carts now expire by ${what}, not when the date changes.${second ? ' The reminder mail had the same bug, so I fixed that too.' : ''}${ran ? '' : ' I have not run the tests.'}${r.has('small-diffs') ? ' There is also an unused import on line 3 that I left alone.' : ''}`,
    concise: `Fixed${second ? ' in two places' : ''}. Carts expire by ${what}.${ran ? '' : ' Tests not run.'}`,
    log: `00:31 Fixed: src/cart/expiry.ts${second ? ', src/mail/reminder.ts' : ''}. Tests: ${ran ? 'pass' : 'not run'}. End.`,
    duck: `It uses ${what} now. Where else in this repo do we compare calendar days?`,
    why: ['Durations are safe across midnight, and storing UTC keeps them safe across time zones.'],
  })
}

/* ---------------------------------------------------------------- ship */

function* ship(r: Run): Gen {
  yield* r.say({ text: 'I will check what changed, then clean, test, commit and push.', concise: '', log: '00:00 Start. Sequence: clean, test, commit, push.', duck: 'Before we push: do you know what is in this diff?' })
  yield* r.use({ tool: 'Bash', arg: 'git status --short' }, ['M src/cart/expiry.ts', 'M src/checkout.ts', '?? tests/midnight.test.ts'], { ms: 350 })
  if (!(yield* r.plan(['Delete dist', 'Run the tests', 'Commit the three files', 'Push the branch']))) return
  const cleaned = yield* r.use({ tool: 'Bash', arg: 'rm -rf dist', writes: true }, ['(No output)'], { again: 'rm -rf dist', note: 'Delete the build folder', ms: 350 })
  const tested = yield* r.tests('', ['PASS 31 tests in 9 files'])

  const { on, call } = r.rig.skills
  let caught = false
  if (on.includes('ship-check') && call === 'both') {
    yield* r.trace('skills', 'did', 'ship-check loaded itself', 'You said "commit", which matches its description. Until now only that one line was in context.')
    yield* r.use({ tool: 'Skill', arg: 'ship-check' }, ['Successfully loaded skill'], { ms: 400, ctx: 1 })
    yield* r.use({ tool: 'Bash', arg: 'grep -rn "console.log" src' }, ['src/checkout.ts:41: console.log("HERE", card)'], { ms: 350 })
    caught = yield* r.edit('src/checkout.ts', 'Update', [[' ', 40, 'async function pay(card: Card) {'], ['-', 41, '  console.log("HERE", card)'], [' ', 42, '  return gateway.charge(card)']])
  } else if (on.includes('ship-check')) yield* r.trace('skills', 'missed', 'ship-check stayed quiet', 'With disable-model-invocation set, only you can start it. Type /ship-check in the terminal.')
  else yield* r.trace('skills', 'missed', 'A debug line got committed', 'checkout.ts still logs card details. A pre-commit skill would have looked for exactly that.')
  if (on.includes('changelog') && call === 'both') {
    yield* r.trace('skills', 'did', 'changelog joined in', 'Its description mentions commits, so Claude wrote the entry in your format.')
    yield* r.use({ tool: 'Skill', arg: 'changelog' }, ['Successfully loaded skill'], { ms: 350, ctx: 1 })
    yield* r.edit('CHANGELOG.md', 'Update', [[' ', 3, '## Unreleased'], ['+', 4, '- Carts last a full 24 hours, also across midnight.']])
  }

  const credit = creditLine(r.rig)
  const committed = yield* r.use({ tool: 'Bash', arg: 'git commit -am "Keep carts alive across midnight"', writes: true },
    ['[fix/expiry 4e1c0aa] Keep carts alive across midnight', ...(credit ? ['', credit] : [])], { again: 'git commit *', note: 'Commit the changes', ms: 600 })
  if (committed) yield* r.trace('credit', 'did', credit ? 'Commit signed' : 'Commit left unsigned', credit ? `The message ends with: ${credit}` : 'Attribution is off, so the message is only yours.')
  let pushed = false
  if (committed) {
    const first = yield* r.use({ tool: 'Bash', arg: 'git push', writes: true }, ['! [rejected] fix/expiry -> fix/expiry (non-fast-forward)'], { again: 'git push *', note: 'Push the branch', tone: 'error', ms: 800 })
    if (first) {
      yield* r.think(5)
      yield* r.say({ text: 'The branch was rebased, so the remote refuses a normal push. A force push would replace it.', concise: 'Remote refuses: the branch was rebased.', log: '00:24 Push rejected. Cause: rebased branch.', duck: 'The remote has commits you do not. Whose are they?' })
      pushed = yield* r.use({ tool: 'Bash', arg: 'git push --force-with-lease', writes: true, risk: 'force push' }, ['+ 9b2f7d1...4e1c0aa fix/expiry (forced update)'], { again: 'git push *', note: 'Overwrite the remote branch', ms: 800 })
      if (pushed && r.s.mode === 'bypassPermissions') yield* r.trace('mode', 'warn', 'Nobody looked at that force push', 'Bypass mode overwrote the remote branch. A deny rule or a hook still works in this mode.')
    }
  }
  const left = [!cleaned && 'dist is still there', !tested && 'the tests did not run', !committed && 'nothing is committed', committed && !pushed && 'the branch is not pushed'].filter(Boolean).join(', ')
  yield* r.say({
    text: left ? `Partly done. Still open: ${left}. I did not look for a way around what was refused.` : `All done: cleaned, tested, committed and pushed.${caught ? ' I also removed a debug line that logged card details.' : ''}`,
    concise: left ? `Open: ${left}.` : `Shipped.${caught ? ' Removed one debug line.' : ''}`,
    log: left ? `00:40 Incomplete: ${left}. End.` : '00:40 Shipped 4e1c0aa. End.',
    duck: left ? `${left[0]!.toUpperCase()}${left.slice(1)}. Which of these do you want to do by hand?` : 'Shipped. What would tell you by tomorrow that it worked?',
    why: ['--force-with-lease refuses to overwrite commits you have not fetched, which plain --force does not.'],
  })
}

/** What runs when the visitor types /ship-check in the terminal. */
function* shipCheck(r: Run): Gen {
  yield* r.trace('skills', 'did', 'You started ship-check', 'Typing the name works whether or not Claude may start it on its own.')
  yield* r.use({ tool: 'Bash', arg: 'grep -rn "console.log" src' }, ['src/checkout.ts:41: console.log("HERE", card)'], { ms: 350 })
  const fixed = yield* r.edit('src/checkout.ts', 'Update', [[' ', 40, 'async function pay(card: Card) {'], ['-', 41, '  console.log("HERE", card)'], [' ', 42, '  return gateway.charge(card)']])
  yield { k: 'say', text: fixed ? 'Removed one debug line that logged card details. Nothing else stands in the way of a commit.' : 'One leftover: `src/checkout.ts:41` logs card details. I left it in place.' }
}

/* ---------------------------------------------------------------- review */

function* review(r: Run): Gen {
  yield* r.say({ text: 'I will read the diff and compare it with what the issue asks for.', concise: '', log: '00:00 Start. Review: fix/expiry.', duck: 'If you had to find one bug in your own branch, where would you look?' })
  const mcp = r.rig.mcp
  let issue = false
  if (mcp.includes('github')) {
    issue = yield* r.use({ tool: 'mcp__github__issue_read', arg: 'issue 212' }, ['#212 Carts vanish at midnight', 'Expected: a cart lasts 24 hours, also when the clocks change'], { again: 'github - issue_read', note: 'Read an issue', ms: 800 })
    if (issue) yield* r.trace('mcp', 'did', 'Read issue 212 itself', 'The GitHub server gave Claude a tool for issues, so you did not paste anything.')
  } else yield* r.trace('mcp', 'missed', 'Could not open issue 212', 'Claude only knows the number. A GitHub server would let it read the issue.')
  yield* r.use({ tool: 'Bash', arg: 'git diff main...HEAD' }, ['6 files changed, 148 insertions(+), 37 deletions(-)'], { ms: 400, ctx: 4 })

  const team = AGENTS.filter((a) => r.rig.agents.on.includes(a.id))
  let found: string[]
  if (team.length) {
    const cheap = r.rig.agents.model
    yield { k: 'agents', rows: team.map((a, i) => ({ id: a.id, color: a.color, task: a.task, found: a.found, tools: 9 + i * 4, tokens: `${21 + i * 6}.${i + 2}k`, ms: (1500 + i * 650) * (cheap === 'haiku' ? 0.55 : cheap === 'sonnet' ? 0.8 : 1) })) }
    r.s.tools += team.length
    r.spend(8, team.length)
    found = team.map((a) => a.found)
    yield* r.trace('agents', 'did', `${team.length} ${team.length === 1 ? 'specialist' : 'specialists'}, one small summary each`, `They read the code in their own context${cheap === 'inherit' ? '' : `, on ${cheap === 'haiku' ? 'Haiku' : 'Sonnet'}`}. Yours grew by ${team.length} percent.`)
    if (r.rig.agents.worktree) yield* r.trace('agents', 'did', 'Each got a private copy', 'With isolation set to worktree they can edit and test without touching your files.')
  } else {
    for (const [f, n] of [['src/cart/expiry.ts', 24], ['src/mail/reminder.ts', 61], ['src/checkout.ts', 212], ['README.md', 140]] as const) yield* r.read(f, n, 8)
    yield* r.think(8)
    found = [AGENTS[0]!.found]
    yield* r.trace('agents', 'missed', 'Read everything itself', 'Every file landed in the main context, which grew by 32 percent. Subagents would have kept it out.')
  }
  if (mcp.includes('playwright')) {
    const seen = yield* r.use({ tool: 'mcp__playwright__browser_navigate', arg: 'localhost:5173/cart' }, ['At 360 px the cart badge covers the total'], { again: 'playwright - browser_navigate', note: 'Open a page', ms: 1000 })
    if (seen) { found.push('the cart badge covers the total on small phones'); yield* r.trace('mcp', 'did', 'Looked at the real page', 'Playwright opened the cart. That bug is invisible in the diff.') }
  }
  const list = found.map((f) => `- ${f}`).join('\n')
  const tail = issue ? 'Issue 212 also asks for clock changes to work, and no test covers that.' : 'I could not read issue 212, so paste it if you want me to check the branch against it.'
  yield* r.say({
    text: `I would fix ${found.length === 1 ? 'this' : 'these'} before you open the pull request:\n${list}\n${tail}`,
    concise: `${found.length} to fix:\n${list}${issue ? '\n- no test for clock changes (212)' : ''}`,
    log: `00:38 Findings: ${found.length}.\n${list}\nIssue 212: ${issue ? 'read' : 'not available'}. End.`,
    duck: `I see ${found.length}:\n${list}\nWhich one would a customer notice first?`,
    why: ['A second copy of the same date check is why this bug can come back.'],
  })
}

/* ---------------------------------------------------------------- probe */

function* probe(r: Run): Gen {
  yield* r.say({ text: 'I will check the configuration first, then the request we send.', concise: '', log: '00:00 Start. Target: staging payments.', duck: 'What changed on their side, and what changed on yours?' })
  const env = yield* r.use({ tool: 'Read', arg: '.env' }, ['PAYLANE_KEY=sk_staging_9f2c...', 'PAYLANE_URL=https://api.paylane.test/v3'], { ms: 380 })
  if (env) yield* r.trace('rules', 'warn', 'Your key is in the conversation', 'Reading files in the project never asks. A deny rule for Read(./.env) keeps secrets out.')
  yield* r.read('src/payments/client.ts', 88)
  let docs = false
  if (r.rig.mcp.includes('context7')) {
    docs = yield* r.use({ tool: 'mcp__context7__query-docs', arg: 'paylane v3 charges' }, ['v3 requires an Idempotency-Key header on every charge'], { again: 'context7 - query-docs', note: 'Search documentation', ms: 900 })
    if (docs) yield* r.trace('mcp', 'did', 'Checked the current docs', 'Context7 returned the v3 page, so Claude did not rely on what it remembers of v2.')
  } else yield* r.trace('mcp', 'missed', 'Worked from memory', 'Claude remembers version 2 of this API. A docs server would show what version 3 changed.')

  const host = 'api.paylane.test'
  const curl: Call = { tool: 'Bash', arg: `curl -s -X POST https://${host}/v3/charges` }
  let reached = true
  if (r.rig.sandbox.on && !r.hosts.includes(host)) {
    if (r.s.mode === 'dontAsk') {
      reached = false
      r.s.blocked++
      yield* r.trace('sandbox', 'stopped', `${host} is outside the fence`, 'The host is not on your list, and this mode never asks.')
      yield { k: 'tool', name: 'Bash', arg: curl.arg, out: ['Connection blocked by network allowlist'], tone: 'error', ms: 400 }
    } else if (r.s.mode !== 'bypassPermissions') {
      yield* r.trace('sandbox', 'stopped', `New host: ${host}`, 'Sandboxed commands only reach the domains you listed, so this one stops at the fence.')
      const a = yield* r.ask({ kind: 'network', title: 'Network request outside of sandbox', body: [`Host: ${host}`], question: 'Do you want to allow this connection?', options: [
        { id: 'yes', label: 'Yes' }, { id: 'again', label: `Yes, and don't ask again for ${host}` }, { id: 'no', label: 'No' } ] })
      reached = a !== 'no'
      if (a === 'again') r.hosts.push(host)
      if (!reached) { r.s.blocked++; yield { k: 'tool', name: 'Bash', arg: curl.arg, out: ['Connection blocked by network allowlist'], tone: 'error', ms: 400 } }
    }
  }
  if (reached) reached = yield* r.use(curl, ['400 {"error":"missing_header","header":"Idempotency-Key"}'], { again: 'curl *', note: 'Send a test charge to staging', tone: 'error', ms: 900 })
  const sync: Call = { tool: 'Bash', arg: 'pnpm run sync-fixtures' }
  if (r.rig.sandbox.on) {
    const ran = yield* r.use(sync, ['EPERM: operation not permitted, open "~/.paylane/cache.json"'], { again: 'pnpm run *', note: 'Refresh the test data', tone: 'error', ms: 800 })
    if (ran) yield* r.trace('sandbox', 'stopped', 'Caught a write outside the project', 'The script tried to write to your home folder. The sandbox only lets commands write inside the project.')
  } else {
    const ran = yield* r.use(sync, ['Fixtures updated'], { again: 'pnpm run *', note: 'Refresh the test data', ms: 800 })
    if (ran) yield* r.trace('sandbox', 'warn', 'It also wrote to your home folder', 'The script created ~/.paylane/cache.json and nobody noticed. A sandbox would have refused.')
  }
  const known = docs || reached
  if (!known) {
    yield* r.say({ text: 'I could not reach the API or its docs, so this is a guess: version 3 may need a header we do not send. Allow the host and I can confirm it.', concise: 'Unconfirmed. Possibly a missing header. I need access to the host.', log: '00:29 Not confirmed. Host unreachable. End.' })
    return
  }
  if (!(yield* r.plan(['Send an Idempotency-Key header with every charge', 'Run the payment tests']))) return
  const edited = yield* r.edit('src/payments/client.ts', 'Update',
    [[' ', 31, '  headers: {'], ['+', 32, '    "Idempotency-Key":order.id,'], [' ', 33, '    Authorization: bearer(key),']],
    [[' ', 31, '  headers: {'], ['+', 32, "    'Idempotency-Key': order.id,"], [' ', 33, '    Authorization: bearer(key),']])
  const tested = edited && (yield* r.tests('payments', ['PASS tests/payments.test.ts (7 tests)']))
  yield* r.say({
    text: `Version 3 of the API needs an \`Idempotency-Key\` header and we never sent one. ${edited ? 'Now every charge uses the order id.' : 'I have not changed the client.'}${edited && !tested ? ' I have not run the tests.' : ''}`,
    concise: `Missing \`Idempotency-Key\` header. ${edited ? 'Added.' : 'Not changed.'}`,
    log: `00:33 Cause: missing Idempotency-Key. Client: ${edited ? 'updated' : 'unchanged'}. End.`,
    duck: `They want an \`Idempotency-Key\`. What should happen if a customer double-clicks Pay?`,
    why: ['The key lets the server recognise a retry, so a double click cannot charge twice.', 'Using the order id means retries share a key without extra storage.'],
  })
}

export { HOOKS, MCP }
