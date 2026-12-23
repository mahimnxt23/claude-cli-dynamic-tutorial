import type {
  AgentId, BaseTheme, Effort, HookId, KeyAction, McpId, MemoryId, Mode, ModelId, PartId, Rig,
  SegmentId, Separator, SkillId, SpinnerSet, StyleId, TaskId, Token,
} from './types'

export const CHECKED_VERSION = '2.1.357'
export const DOCS = 'https://code.claude.com/docs/en/'

export interface Part {
  id: PartId
  name: string
  group: 'Look' | 'Voice' | 'Control' | 'Reach' | 'Deep end'
  line: string
  /** One paragraph shown above the controls. */
  intro: string
  /** A thing people get wrong. */
  catch: string
  docs: string
  task: TaskId
}

export const PARTS: Part[] = [
  { id: 'theme', name: 'Theme', group: 'Look', line: 'Recolor the interface, one token at a time.', task: 'fix', docs: 'terminal-config',
    intro: 'Start from a built-in theme, then override single color tokens. Claude Code reloads the file while it runs, so you can tune it live.',
    catch: 'A theme colors what Claude Code draws. The background behind it belongs to your terminal app.' },
  { id: 'statusline', name: 'Status line', group: 'Look', line: 'Your own readout under the prompt.', task: 'fix', docs: 'statusline',
    intro: 'Claude Code sends session data as JSON to a script you own and prints whatever it returns. Pick the pieces and their order; the script is written for you.',
    catch: 'It hides while a permission prompt is open, and it costs no tokens.' },
  { id: 'spinner', name: 'Spinner', group: 'Look', line: 'Pick the words you wait with.', task: 'fix', docs: 'settings-reference',
    intro: 'The word beside the spinner comes from a list. Add your own to it, or replace the list completely.',
    catch: 'Replace mode with an empty list quietly keeps the built-in words.' },
  { id: 'style', name: 'Output style', group: 'Voice', line: 'Change how Claude talks, not what it can do.', task: 'fix', docs: 'output-styles',
    intro: 'An output style sets tone and format for every reply. Four extra styles are built in, and a custom one is a single Markdown file.',
    catch: 'Custom styles drop the built-in coding instructions unless you set keep-coding-instructions to true.' },
  { id: 'memory', name: 'CLAUDE.md', group: 'Voice', line: 'House rules Claude reads every session.', task: 'fix', docs: 'memory',
    intro: 'Tell Claude what it cannot guess from your code. Each line here changes a real step in the session on the right.',
    catch: 'This is guidance, not a lock. If a rule must hold every time, make it a hook or a deny rule.' },
  { id: 'credit', name: 'Commit credit', group: 'Voice', line: 'Decide what gets signed under your commits.', task: 'ship', docs: 'settings-reference',
    intro: 'Claude Code adds a trailer to commits and a line to pull requests. Keep it, rewrite it or turn it off.',
    catch: 'Setting attribution to false needs version 2.1.281 or later. Older versions skip the whole settings file.' },
  { id: 'mode', name: 'Permission mode', group: 'Control', line: 'How long the leash is by default.', task: 'ship', docs: 'permission-modes',
    intro: 'The mode decides what runs without asking. Run the same task in two modes and compare how often you are stopped.',
    catch: 'Auto and bypass only count in your user settings. A project file cannot switch them on.' },
  { id: 'rules', name: 'Permission rules', group: 'Control', line: 'Exact commands to allow, ask about or refuse.', task: 'ship', docs: 'permissions',
    intro: 'Rules sit on top of the mode. Deny is checked first, then ask, then allow, and the first match wins.',
    catch: 'Bash(ls *) does not match lsof, but Bash(ls*) does. The space is part of the rule.' },
  { id: 'sandbox', name: 'Sandbox', group: 'Control', line: 'Fence shell commands instead of watching them.', task: 'probe', docs: 'sandboxing',
    intro: 'The sandbox limits what shell commands can write and which hosts they reach. With the fence up, you can let commands run unasked.',
    catch: 'It works on macOS, Linux and WSL2, not on native Windows. Auto-allow is off until you turn it on.' },
  { id: 'hooks', name: 'Hooks', group: 'Control', line: 'Your scripts, fired at exact moments.', task: 'fix', docs: 'hooks',
    intro: 'A hook runs a command when something happens: before a tool, after an edit, when Claude tries to stop. It can also say no.',
    catch: 'Exit code 2 blocks. Exit code 1 only logs an error, and the action goes ahead.' },
  { id: 'skills', name: 'Skills', group: 'Reach', line: 'Playbooks Claude loads when they fit.', task: 'ship', docs: 'skills',
    intro: 'A skill is a folder with instructions. Only its description sits in context until it is needed, so a long playbook costs little.',
    catch: 'If Claude never uses your skill, the description is usually the problem, not the instructions.' },
  { id: 'agents', name: 'Subagents', group: 'Reach', line: 'Specialists with their own context window.', task: 'review', docs: 'sub-agents',
    intro: 'Each subagent works in a separate context and reports back a summary. Watch the context meter with and without them.',
    catch: 'They cannot see your conversation. Everything they need has to be in the task they are given.' },
  { id: 'mcp', name: 'MCP servers', group: 'Reach', line: 'Plug in tools that live elsewhere.', task: 'review', docs: 'mcp',
    intro: 'MCP servers hand Claude new tools: your issue tracker, live docs, a browser. Without one, Claude has to ask you to paste things.',
    catch: 'Servers in a project .mcp.json ask for your approval the first time.' },
  { id: 'model', name: 'Model and effort', group: 'Deep end', line: 'Trade speed against depth.', task: 'fix', docs: 'model-config',
    intro: 'Choose who does the work and how hard it thinks. Times and costs here are illustrative, but the direction is right.',
    catch: 'opusplan uses Opus while planning and Sonnet to carry the plan out.' },
  { id: 'keys', name: 'Keybindings', group: 'Deep end', line: 'Rebind the keys your fingers already know.', task: 'fix', docs: 'keybindings',
    intro: 'Record a shortcut, then click into the terminal and press it. Changes to the real file apply without a restart.',
    catch: 'Ctrl+C, Ctrl+D and Ctrl+M cannot be rebound.' },
  { id: 'mods', name: 'Mods', group: 'Deep end', line: 'Rewrite the interface with your own code.', task: 'fix', docs: 'plugins/mods/overview',
    intro: 'A mod is JavaScript that runs inside Claude Code. This one counts tool calls beside the spinner and adds a command that reports the total.',
    catch: 'Mods run with your permissions and are not sandboxed. Read one before you install it.' },
]
export const partById = (id: string) => PARTS.find((p) => p.id === id)

/* ---------- theme ---------- */

const DARK: Record<Token, string> = {
  claude: '#d77757', text: '#eceae5', inactive: '#a3a3a3', subtle: '#5c5c5c', permission: '#b1b9f9',
  success: '#4eba65', error: '#ff6b80', warning: '#ffc107', promptBorder: '#888888', planMode: '#5fb3a8',
  autoAccept: '#af87ff', diffAdded: '#225c2b', diffRemoved: '#7a2936', userMessageBackground: '#373634',
}
const LIGHT: Record<Token, string> = {
  claude: '#b9552f', text: '#141413', inactive: '#666461', subtle: '#b5b1a8', permission: '#4a5be0',
  success: '#2c7a39', error: '#ab2b3f', warning: '#8a6116', promptBorder: '#8f8c86', planMode: '#006666',
  autoAccept: '#7a1fe0', diffAdded: '#a9e5b2', diffRemoved: '#ffc4cc', userMessageBackground: '#ebe7df',
}
export const BASES: Record<BaseTheme, Record<Token, string>> = {
  dark: DARK,
  light: LIGHT,
  'dark-daltonized': { ...DARK, claude: '#ff9933', success: '#3399ff', diffAdded: '#004466', diffRemoved: '#660000', planMode: '#66b2b2' },
  'light-daltonized': { ...LIGHT, claude: '#b35900', success: '#00588f', diffAdded: '#99ccff', diffRemoved: '#ffcccc', planMode: '#336666' },
}
export const BASE_LABEL: Record<BaseTheme, string> = {
  dark: 'Dark', light: 'Light', 'dark-daltonized': 'Dark, colorblind-friendly', 'light-daltonized': 'Light, colorblind-friendly',
}
export const isLight = (b: BaseTheme) => b.startsWith('light')

export const EDITABLE: { token: Token; label: string; where: string }[] = [
  { token: 'claude', label: 'Accent', where: 'Spinner and logo' },
  { token: 'promptBorder', label: 'Prompt border', where: 'Lines around the input' },
  { token: 'permission', label: 'Permission', where: 'Permission prompts' },
  { token: 'success', label: 'Success', where: 'Finished steps' },
  { token: 'error', label: 'Error', where: 'Failed and blocked steps' },
  { token: 'diffAdded', label: 'Added lines', where: 'Behind new code' },
  { token: 'diffRemoved', label: 'Removed lines', where: 'Behind deleted code' },
  { token: 'userMessageBackground', label: 'Your messages', where: 'Behind what you type' },
]
export const THEME_PRESETS: Rig['theme'][] = [
  { name: 'Stock', base: 'dark', overrides: {} },
  { name: 'Midnight', base: 'dark', overrides: { claude: '#a78bfa', promptBorder: '#6d5bd0', permission: '#7dd3fc', diffAdded: '#14532d', diffRemoved: '#7f1d1d', userMessageBackground: '#26215a' } },
  { name: 'Moss', base: 'dark', overrides: { claude: '#a3c76d', promptBorder: '#6f8a4a', permission: '#e3c578', success: '#a3c76d', diffAdded: '#2f4a1e', diffRemoved: '#5e2f22', userMessageBackground: '#2c3323' } },
  { name: 'Dracula', base: 'dark', overrides: { claude: '#bd93f9', promptBorder: '#6272a4', permission: '#8be9fd', success: '#50fa7b', error: '#ff5555', diffAdded: '#1f5133', diffRemoved: '#6b2737', userMessageBackground: '#44475a' } },
  { name: 'Riso', base: 'light', overrides: { claude: '#e0245e', promptBorder: '#1f5fae', permission: '#1f5fae', success: '#00725c', diffAdded: '#bfe6d3', diffRemoved: '#ffd0da', userMessageBackground: '#ffeec2' } },
  { name: 'Ledger', base: 'light', overrides: { claude: '#2f5d50', promptBorder: '#2f5d50', permission: '#7a4a12', diffAdded: '#cfe3c8', diffRemoved: '#f1cfc4', userMessageBackground: '#e4eadf' } },
]
export const SWATCHES = [
  '#d77757', '#e8a55a', '#e3c578', '#a3c76d', '#4eba65', '#5db8a6', '#7dd3fc', '#6d8df7',
  '#a78bfa', '#bd93f9', '#f08fc0', '#ff5555', '#e0245e', '#1f5fae', '#2f5d50', '#7a4a12',
  '#14532d', '#7f1d1d', '#26215a', '#2c3323', '#44475a', '#ffeec2', '#cfe3c8', '#ffffff',
]

/* ---------- status line ---------- */

export const SEGMENTS: { id: SegmentId; label: string; field: string }[] = [
  { id: 'model', label: 'Model', field: 'model.display_name' },
  { id: 'effort', label: 'Effort', field: 'effort.level' },
  { id: 'dir', label: 'Folder', field: 'workspace.current_dir' },
  { id: 'branch', label: 'Git branch', field: 'git, run by the script' },
  { id: 'context', label: 'Context bar', field: 'context_window.used_percentage' },
  { id: 'cost', label: 'Cost', field: 'cost.total_cost_usd' },
  { id: 'duration', label: 'Session time', field: 'cost.total_duration_ms' },
  { id: 'lines', label: 'Lines changed', field: 'cost.total_lines_added' },
  { id: 'limits', label: '5-hour limit', field: 'rate_limits.five_hour' },
  { id: 'style', label: 'Output style', field: 'output_style.name' },
]
export const SEPARATORS: Record<Separator, { label: string; text: string }> = {
  space: { label: 'Space', text: '   ' },
  pipe: { label: 'Pipe', text: ' | ' },
  slash: { label: 'Slash', text: ' / ' },
  chevron: { label: 'Chevron', text: ' › ' },
}

/* ---------- spinner ---------- */

export const STOCK_VERBS = ['Accomplishing', 'Architecting', 'Baking', 'Pondering', 'Crafting']
export const SPINNER_SETS: Record<SpinnerSet, { label: string; words: string[] }> = {
  stock: { label: 'Stock', words: [] },
  kitchen: { label: 'Kitchen', words: ['Reducing the sauce', 'Proofing', 'Deglazing', 'Tasting for salt', 'Plating'] },
  noir: { label: 'Noir', words: ['Tailing a suspect', 'Dusting for prints', 'Lighting a match', 'Following the money', 'Closing the blinds'] },
  heist: { label: 'Heist', words: ['Casing the joint', 'Cracking the safe', 'Looping the cameras', 'Bribing the guard', 'Starting the van'] },
  garden: { label: 'Garden', words: ['Pruning', 'Turning the compost', 'Repotting', 'Waiting for rain', 'Staking tomatoes'] },
  custom: { label: 'Your own', words: [] },
}
export const spinnerWords = (r: Rig): string[] => {
  const own = r.spinner.set === 'custom' ? r.spinner.words : SPINNER_SETS[r.spinner.set].words
  if (r.spinner.set === 'stock' || own.length === 0) return STOCK_VERBS
  return r.spinner.mode === 'replace' ? own : own.flatMap((w, i) => [w, STOCK_VERBS[i % STOCK_VERBS.length]!])
}

/* ---------- voice ---------- */

export const STYLES: { id: StyleId; custom?: boolean; line: string }[] = [
  { id: 'Default', line: 'The standard voice' },
  { id: 'Proactive', line: 'Assumes and gets going' },
  { id: 'Concise', line: 'Result first, no recap' },
  { id: 'Explanatory', line: 'Adds the reasoning' },
  { id: 'Learning', line: 'Leaves a piece for you' },
  { id: 'Flight recorder', custom: true, line: 'Timestamps, facts, no adjectives' },
  { id: 'Rubber duck', custom: true, line: 'Answers with a question' },
]
export const MEMORY: { id: MemoryId; label: string; text: string; effect: string }[] = [
  { id: 'pnpm', label: 'Name the package manager', text: 'Use pnpm for everything. npm and yarn do not work in this repo.', effect: 'No wasted first try with npm' },
  { id: 'test-first', label: 'Ask for a failing test first', text: 'For a bug fix, write a test that fails before you touch the source.', effect: 'A test appears before the fix' },
  { id: 'no-comments', label: 'No obvious comments', text: 'Do not add comments that restate the code.', effect: 'One line less in the diff' },
  { id: 'small-diffs', label: 'Keep diffs small', text: 'Change only what the task needs. Mention other problems instead of fixing them.', effect: 'Leaves the rename alone' },
  { id: 'dates', label: 'Rule for date code only', text: 'Compare timestamps, never calendar days. Store and compare in UTC.', effect: 'Loads only when a matching file is read' },
]
export const DEFAULT_CREDIT = 'Co-Authored-By: Claude <noreply@anthropic.com>'

/* ---------- control ---------- */

export const MODES: { id: Mode; label: string; line: string; footer: string }[] = [
  { id: 'default', label: 'Manual', line: 'Reads freely, asks for the rest', footer: 'manual mode on' },
  { id: 'acceptEdits', label: 'Accept edits', line: 'Edits files, asks for commands', footer: 'accept edits on' },
  { id: 'plan', label: 'Plan', line: 'Looks around, proposes, waits', footer: 'plan mode on' },
  { id: 'auto', label: 'Auto', line: 'Runs, with a safety check on each step', footer: 'auto mode on' },
  { id: 'dontAsk', label: "Don't ask", line: 'Refuses anything not pre-approved', footer: "don't ask on" },
  { id: 'bypassPermissions', label: 'Bypass', line: 'Runs everything. Containers only', footer: 'bypass permissions on' },
]
export const RULE_IDEAS: { list: 'allow' | 'ask' | 'deny'; rule: string; why: string }[] = [
  { list: 'allow', rule: 'Bash(pnpm test *)', why: 'Tests without asking' },
  { list: 'allow', rule: 'Bash(git commit *)', why: 'Commits without asking' },
  { list: 'ask', rule: 'Bash(git push *)', why: 'Always check pushes' },
  { list: 'deny', rule: 'Bash(git push --force*)', why: 'Never force push' },
  { list: 'deny', rule: 'Bash(rm *)', why: 'Never delete by shell' },
  { list: 'deny', rule: 'Read(./.env)', why: 'Keep secrets unread' },
]
export const HOOKS: { id: HookId; event: string; label: string; line: string; task: TaskId }[] = [
  { id: 'context', event: 'SessionStart', label: 'Brief Claude on the branch', line: 'Prints recent commits into context', task: 'fix' },
  { id: 'guard', event: 'PreToolUse', label: 'Block dangerous commands', line: 'Refuses rm -rf and force pushes', task: 'ship' },
  { id: 'format', event: 'PostToolUse', label: 'Format after every edit', line: 'Runs Prettier on the changed file', task: 'fix' },
  { id: 'bell', event: 'Notification', label: 'Ring when it needs me', line: 'Beeps if a prompt waits about six seconds', task: 'ship' },
  { id: 'gate', event: 'Stop', label: 'No stopping while tests fail', line: 'Sends Claude back to work', task: 'fix' },
]

/* ---------- reach ---------- */

export const SKILLS: { id: SkillId; label: string; line: string }[] = [
  { id: 'ship-check', label: 'ship-check', line: 'Looks for leftovers before a commit' },
  { id: 'changelog', label: 'changelog', line: 'Writes the entry in your format' },
]
export const AGENTS: { id: AgentId; color: string; line: string; task: string; found: string }[] = [
  { id: 'reviewer', color: '#7dd3fc', line: 'Hunts for bugs in the diff', task: 'Review the expiry change', found: 'reminder.ts still compares calendar days' },
  { id: 'tester', color: '#a3c76d', line: 'Looks for missing tests', task: 'Check test coverage', found: 'no test for a cart created at midnight' },
  { id: 'docs-writer', color: '#f0a6ca', line: 'Compares docs to behavior', task: 'Compare the docs', found: 'README says carts last "until tomorrow"' },
]
export const MCP: { id: McpId; label: string; line: string; task: TaskId }[] = [
  { id: 'github', label: 'GitHub', line: 'Reads the linked issue', task: 'review' },
  { id: 'playwright', label: 'Playwright', line: 'Opens the page in a browser', task: 'review' },
  { id: 'context7', label: 'Context7', line: 'Looks up current library docs', task: 'probe' },
]

/* ---------- deep end ---------- */

export const MODELS: { id: ModelId; label: string; display: string; line: string; pace: number; price: number }[] = [
  { id: 'opus', label: 'Opus', display: 'Opus 5.6', line: 'Most coding work', pace: 1, price: 1 },
  { id: 'sonnet', label: 'Sonnet', display: 'Sonnet 5.6', line: 'Lighter, well-scoped tasks', pace: 0.7, price: 0.6 },
  { id: 'haiku', label: 'Haiku', display: 'Haiku 5.5', line: 'Quick and simple jobs', pace: 0.45, price: 0.2 },
  { id: 'opusplan', label: 'Opus plan', display: 'Opus 5.6', line: 'Opus plans, Sonnet builds', pace: 0.8, price: 0.75 },
]
export const EFFORTS: Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']

export const KEY_ACTIONS: { id: KeyAction; label: string; preset: string | null; result: string }[] = [
  { id: 'chat:cycleMode', label: 'Switch permission mode', preset: 'shift+tab', result: 'mode' },
  { id: 'chat:modelPicker', label: 'Switch model', preset: 'meta+p', result: 'model' },
  { id: 'chat:stash', label: 'Stash the prompt', preset: 'ctrl+s', result: 'stash' },
  { id: 'chat:externalEditor', label: 'Open in your editor', preset: 'ctrl+g', result: 'editor' },
  { id: 'chat:thinkingToggle', label: 'Toggle thinking', preset: 'meta+t', result: 'thinking' },
  { id: 'command:ship-check', label: 'Run /ship-check', preset: null, result: 'command' },
]

export const TASKS: { id: TaskId; label: string; prompt: string }[] = [
  { id: 'fix', label: 'Fix a bug', prompt: 'The cart test fails near midnight. Find out why and fix it.' },
  { id: 'ship', label: 'Ship it', prompt: 'Clean the build folder, run the tests, commit this and push.' },
  { id: 'review', label: 'Review a branch', prompt: 'Review this branch before I open a pull request. It should close issue 212.' },
  { id: 'probe', label: 'Debug an API', prompt: 'Payments fail in staging. Work out why the API rejects us.' },
]
