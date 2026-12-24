import { DEFAULT_CREDIT, THEME_PRESETS } from './catalog'
import type { Rig, TaskId } from './types'

export const STOCK: Rig = {
  theme: THEME_PRESETS[0]!,
  statusline: { on: false, segments: ['model', 'dir', 'context'], separator: 'pipe', color: true },
  spinner: { set: 'stock', mode: 'replace', words: ['Tinkering'], tips: true, reduceMotion: false },
  style: 'Default',
  memory: [],
  credit: { mode: 'standard', text: 'Assisted-by: Claude Code' },
  mode: 'default',
  rules: { allow: [], ask: [], deny: [] },
  sandbox: { on: false, autoAllow: false, domains: ['registry.npmjs.org'] },
  hooks: [],
  skills: { on: [], call: 'both' },
  agents: { on: [], model: 'inherit', worktree: false },
  mcp: [],
  model: { id: 'opus', effort: 'high' },
  keys: {},
  mods: { tally: false, label: 'tool calls', command: 'tally' },
}

const theme = (name: string) => THEME_PRESETS.find((t) => t.name === name)!

export interface Build { id: string; name: string; line: string; why: string; task: TaskId; rig: Rig }

export const BUILDS: Build[] = [
  { id: 'night-shift', name: 'Night shift', task: 'fix', line: 'Leave it running, sleep fine.',
    why: 'Auto mode does the work, deny rules hold the line, and the Stop hook refuses to finish on red tests.',
    rig: { ...STOCK, theme: theme('Midnight'), mode: 'auto', hooks: ['guard', 'format', 'gate'],
      statusline: { on: true, segments: ['model', 'branch', 'context', 'cost', 'duration'], separator: 'pipe', color: true },
      spinner: { ...STOCK.spinner, set: 'noir', tips: false }, memory: ['pnpm', 'test-first', 'small-diffs'],
      rules: { allow: [], ask: [], deny: ['Bash(git push --force*)', 'Read(./.env)'] } } },
  { id: 'locksmith', name: 'Locksmith', task: 'probe', line: 'Trust nothing by default.',
    why: 'A sandbox fences the shell, secrets are unreadable, and pushes always stop at your desk.',
    rig: { ...STOCK, theme: theme('Ledger'), hooks: ['guard', 'bell'], sandbox: { on: true, autoAllow: true, domains: ['registry.npmjs.org'] },
      statusline: { on: true, segments: ['dir', 'branch', 'model'], separator: 'slash', color: false },
      rules: { allow: ['Bash(pnpm test *)'], ask: ['Bash(git push *)'], deny: ['Read(./.env)', 'Bash(rm *)'] }, memory: ['pnpm'], credit: { mode: 'off', text: '' } } },
  { id: 'apprentice', name: 'Apprentice', task: 'fix', line: 'Get better while the work gets done.',
    why: 'The Learning style explains its choices and leaves one real decision for you to write.',
    rig: { ...STOCK, theme: theme('Riso'), style: 'Learning', memory: ['pnpm', 'dates'], model: { id: 'opus', effort: 'xhigh' },
      statusline: { on: true, segments: ['style', 'context', 'effort'], separator: 'chevron', color: true },
      spinner: { ...STOCK.spinner, set: 'garden' } } },
  { id: 'review-board', name: 'Review board', task: 'review', line: 'Three opinions, one context window.',
    why: 'Subagents read the diff in parallel, GitHub brings the issue and Playwright opens the page.',
    rig: { ...STOCK, theme: theme('Dracula'), agents: { on: ['reviewer', 'tester', 'docs-writer'], model: 'sonnet', worktree: false }, mcp: ['github', 'playwright'],
      rules: { allow: ['mcp__github__*', 'mcp__playwright__*'], ask: [], deny: [] },
      statusline: { on: true, segments: ['model', 'context', 'limits', 'cost'], separator: 'pipe', color: true }, style: 'Concise' } },
  { id: 'assembly-line', name: 'Assembly line', task: 'ship', line: 'From done to pushed without babysitting.',
    why: 'Edits and safe commands pass, a skill checks for leftovers, and only the push asks.',
    rig: { ...STOCK, theme: theme('Moss'), mode: 'acceptEdits', style: 'Concise', memory: ['pnpm', 'small-diffs'], hooks: ['format', 'guard'],
      skills: { on: ['ship-check', 'changelog'], call: 'both' }, spinner: { ...STOCK.spinner, set: 'kitchen' },
      rules: { allow: ['Bash(pnpm *)', 'Bash(git commit *)', 'Bash(git add *)'], ask: ['Bash(git push *)'], deny: [] },
      statusline: { on: true, segments: ['branch', 'lines', 'context'], separator: 'space', color: true }, credit: { mode: 'custom', text: 'Assisted-by: Claude Code' } } },
  { id: 'mad-scientist', name: 'Mad scientist', task: 'fix', line: 'Everything that can be changed, changed.',
    why: 'A mod in the spinner, rebound keys, a custom voice and every readout at once.',
    rig: { ...STOCK, theme: { name: 'Reactor', base: 'dark', overrides: { claude: '#e3c578', promptBorder: '#5db8a6', permission: '#f08fc0', success: '#5db8a6', diffAdded: '#14532d', diffRemoved: '#7f1d1d', userMessageBackground: '#2c3323' } },
      style: 'Flight recorder', mods: { tally: true, label: 'experiments', command: 'tally' }, spinner: { ...STOCK.spinner, set: 'heist' },
      statusline: { on: true, segments: ['model', 'effort', 'dir', 'context', 'lines', 'cost', 'limits'], separator: 'chevron', color: true },
      keys: { 'chat:cycleMode': 'ctrl+e', 'command:ship-check': 'meta+k' }, hooks: ['context', 'format'], memory: ['pnpm', 'no-comments'],
      skills: { on: ['ship-check'], call: 'both' }, model: { id: 'opus', effort: 'max' }, mode: 'acceptEdits' } },
]
export { DEFAULT_CREDIT }
