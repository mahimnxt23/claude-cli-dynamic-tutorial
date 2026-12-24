import { THEME_PRESETS } from '../rig/catalog'
import type { PartId, Rig, TaskId } from '../rig/types'
import type { Stats } from '../sim/events'

export interface Run { task: TaskId; done: boolean; stats: Pick<Stats, 'asked' | 'blocked' | 'context'>; traced: PartId[] }
export interface Mission {
  goal: string
  /** Shown once solved: what it proved. */
  proof: string
  task: TaskId
  solved: (rig: Rig, run: Run) => boolean
  /** The "Show me" button. */
  show: (rig: Rig) => Rig
}
const add = <T,>(list: T[], x: T) => (list.includes(x) ? list : [...list, x])
const presetAccents = THEME_PRESETS.map((t) => t.overrides.claude)

/** One small goal per part, so nobody has to guess what to do on a page. */
export const MISSIONS: Record<PartId, Mission> = {
  theme: { goal: 'Give the accent a color that no preset has.', proof: 'One changed token is enough. The rest comes from the base theme.', task: 'fix',
    solved: (r) => !!r.theme.overrides.claude && !presetAccents.includes(r.theme.overrides.claude), show: (r) => ({ ...r, theme: { ...r.theme, name: 'My theme', overrides: { ...r.theme.overrides, claude: '#5db8a6' } } }) },
  statusline: { goal: 'Turn it on and put the context bar first.', proof: 'The order in the list is the order your script prints.', task: 'fix',
    solved: (r) => r.statusline.on && r.statusline.segments[0] === 'context', show: (r) => ({ ...r, statusline: { ...r.statusline, on: true, segments: ['context', ...r.statusline.segments.filter((s) => s !== 'context')] } }) },
  spinner: { goal: 'Swap the words and finish a run with them.', proof: 'In replace mode, only your words are left.', task: 'fix',
    solved: (r, run) => r.spinner.set !== 'stock' && run.done, show: (r) => ({ ...r, spinner: { ...r.spinner, set: 'heist' } }) },
  style: { goal: 'Pick the Learning style and write the missing line yourself.', proof: 'Learning leaves a real decision for you on purpose.', task: 'fix',
    solved: (r, run) => r.style === 'Learning' && run.done && run.task === 'fix', show: (r) => ({ ...r, style: 'Learning' }) },
  memory: { goal: 'Get rid of the wasted npm step.', proof: 'One line about the package manager saved a step.', task: 'fix',
    solved: (r, run) => r.memory.includes('pnpm') && run.done, show: (r) => ({ ...r, memory: add(r.memory, 'pnpm') }) },
  credit: { goal: 'Ship a commit without the standard trailer.', proof: 'Look at the commit in the terminal. The line is gone.', task: 'ship',
    solved: (r, run) => r.credit.mode !== 'standard' && run.done && run.task === 'ship', show: (r) => ({ ...r, credit: { ...r.credit, mode: 'off' } }) },
  mode: { goal: 'Finish "Ship it" without being asked anything.', proof: 'Fewer questions means more trust. Rules and hooks still apply.', task: 'ship',
    solved: (_, run) => run.done && run.task === 'ship' && run.stats.asked === 0, show: (r) => ({ ...r, mode: 'auto', rules: { ...r.rules, ask: [] } }) },
  rules: { goal: 'Stop the force push with a deny rule.', proof: 'The rule answered before the mode had a say.', task: 'ship',
    solved: (r, run) => r.rules.deny.some((x) => x.includes('push')) && run.done && run.stats.blocked > 0, show: (r) => ({ ...r, rules: { ...r.rules, deny: add(r.rules.deny, 'Bash(git push --force*)') } }) },
  sandbox: { goal: 'Raise the fence and let fenced commands run unasked.', proof: 'Inside the fence, a command cannot reach much, so asking adds little.', task: 'probe',
    solved: (r, run) => r.sandbox.on && r.sandbox.autoAllow && run.done, show: (r) => ({ ...r, sandbox: { ...r.sandbox, on: true, autoAllow: true } }) },
  hooks: { goal: 'Catch the second bug before Claude calls it done.', proof: 'The Stop hook ran the whole suite and sent Claude back.', task: 'fix',
    solved: (r, run) => r.hooks.includes('gate') && run.done && run.task === 'fix', show: (r) => ({ ...r, hooks: add(r.hooks, 'gate') }) },
  skills: { goal: 'Let ship-check find the leftover before the commit.', proof: 'You can also type /ship-check in the terminal.', task: 'ship',
    solved: (r, run) => r.skills.on.includes('ship-check') && run.done && run.traced.includes('skills'), show: (r) => ({ ...r, skills: { on: add(r.skills.on, 'ship-check'), call: 'both' } }) },
  agents: { goal: 'Finish the review with less than 30% context used.', proof: 'The reading happened elsewhere. Only the findings came back.', task: 'review',
    solved: (r, run) => r.agents.on.length > 0 && run.done && run.task === 'review' && run.stats.context < 30, show: (r) => ({ ...r, agents: { ...r.agents, on: ['reviewer', 'tester', 'docs-writer'] } }) },
  mcp: { goal: 'Let Claude open issue 212 by itself.', proof: 'With the server connected, nobody had to paste anything.', task: 'review',
    solved: (r, run) => r.mcp.includes('github') && run.done && run.task === 'review', show: (r) => ({ ...r, mcp: add(r.mcp, 'github') }) },
  model: { goal: 'Run the fix with Haiku and compare it with your last run.', proof: 'Faster and cheaper. The status line can show both.', task: 'fix',
    solved: (r, run) => r.model.id === 'haiku' && run.done, show: (r) => ({ ...r, model: { ...r.model, id: 'haiku' } }) },
  keys: { goal: 'Move one shortcut to a key you like better.', proof: 'Click the terminal and press it. The real file applies without a restart too.', task: 'fix',
    solved: (r) => Object.values(r.keys).some((k) => typeof k === 'string'), show: (r) => ({ ...r, keys: { ...r.keys, 'chat:cycleMode': 'ctrl+e' } }) },
  mods: { goal: 'Switch the counter on and finish a run.', proof: 'Your command works too. Type it in the terminal.', task: 'fix',
    solved: (r, run) => r.mods.tally && run.done && run.traced.includes('mods'), show: (r) => ({ ...r, mods: { ...r.mods, tally: true } }) },
}
