import { AGENTS, KEY_ACTIONS, MCP, MEMORY, SKILLS, SPINNER_SETS, STYLES } from './catalog'
import { GUARD_PATTERN } from './decide'
import { statuslineScript } from './statusline'
import type { AgentId, HookId, McpId, PartId, Rig, SkillId, StyleId } from './types'

export interface OutFile {
  /** Where it goes: your home folder, the project root, or a plugin folder. */
  root: 'home' | 'project' | 'plugin'
  path: string
  text: string
  parts: PartId[]
}

type Json = Record<string, unknown>
const json = (v: unknown) => JSON.stringify(v, null, 2) + '\n'
const slug = (s: string, fallback: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback
const themeSlug = (rig: Rig) => slug(rig.theme.name, 'my-theme')
export const modCommand = (rig: Rig) => slug(rig.mods.command, 'tally')

const STYLE_TEXT: Partial<Record<StyleId, { description: string; body: string }>> = {
  'Flight recorder': {
    description: 'Terse timestamped log entries',
    body: 'Write every update as a log line: a session clock (mm:ss), then a fact.\n\nNo adjectives, no greetings, no recap. State causes and results. Report failures in full.',
  },
  'Rubber duck': {
    description: 'Helps you think by asking',
    body: 'Do the work as usual, but explain by asking. State the key finding in one short sentence, then ask the one question that would help the user understand it.\n\nNever hide errors, risks or test results behind a question.',
  },
}
const SKILL_TEXT: Record<SkillId, { description: string; body: string }> = {
  'ship-check': {
    description: 'Checks for leftovers before code is committed. Use before every commit, or when the user says commit, ship or push.',
    body: '1. Search changed files for debug output, commented-out code and TODO notes added on this branch.\n2. Check that no secrets or personal data are logged.\n3. Fix what is clearly a leftover. List anything you are unsure about and ask.',
  },
  changelog: {
    description: 'Adds a changelog entry in the house format. Use when committing a change that users will notice.',
    body: 'Add one line under "Unreleased" in CHANGELOG.md.\n\nDescribe what changed for the user, not what changed in the code. Start with a noun, end with a period.',
  },
}
const AGENT_TEXT: Record<AgentId, { description: string; tools: string; color: string; body: string }> = {
  reviewer: {
    description: 'Reviews a diff for bugs. Use before opening a pull request.', tools: 'Read, Grep, Glob, Bash', color: 'cyan',
    body: 'Read the diff of this branch against main. Look for logic errors, copies of the same mistake elsewhere, and unhandled cases.\n\nReport each finding with a file, a line and a concrete way to trigger it. Say so if you find nothing.',
  },
  tester: {
    description: 'Finds missing tests for a change. Use after a bug fix or a new feature.', tools: 'Read, Grep, Glob, Bash', color: 'green',
    body: 'Compare the changed code with its tests. Name the inputs nobody tests, most likely failure first.\n\nDo not write the tests. Describe each one in a sentence.',
  },
  'docs-writer': {
    description: 'Compares documentation with what the code does. Use when behavior changes.', tools: 'Read, Grep, Glob', color: 'pink',
    body: 'Find every sentence in the docs that the change makes wrong. Quote it and suggest a replacement of the same length.',
  },
}
const MCP_JSON: Record<McpId, Json> = {
  github: { type: 'http', url: 'https://api.githubcopilot.com/mcp/' },
  playwright: { command: 'npx', args: ['-y', '@playwright/mcp@latest'] },
  context7: { type: 'http', url: 'https://mcp.context7.com/mcp' },
}

const code = (...lines: string[]) => lines.join('\n') + '\n'
const STDIN = ["import { readFileSync } from 'node:fs'", '', "const input = JSON.parse(readFileSync(0, 'utf8'))"]
export const HOOK_SCRIPTS: Record<HookId, string> = {
  context: code(
    '// SessionStart: whatever this prints becomes context for Claude.',
    "import { execFileSync } from 'node:child_process'", '',
    'const git = (...args) => {',
    "  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() }",
    "  catch { return '' }", '}',
    "const branch = git('branch', '--show-current')",
    "if (branch) console.log('Branch: ' + branch + '\\nRecent commits:\\n' + git('log', '--oneline', '-5'))"),
  guard: code(
    '// PreToolUse: exit code 2 blocks the command, and Claude reads the reason from stderr.',
    ...STDIN, "const command = input.tool_input?.command ?? ''", '',
    'if (/' + GUARD_PATTERN + '/.test(command)) {', "  console.error('Blocked by your guard hook')", '  process.exit(2)', '}'),
  format: code(
    '// PostToolUse: formats the file Claude just changed. Needs Prettier in the project.',
    "import { spawnSync } from 'node:child_process'", ...STDIN,
    'const file = input.tool_input?.file_path', '',
    'if (file && /\\.(ts|tsx|js|jsx|mjs|css|json|md)$/.test(file)) {',
    "  spawnSync(process.execPath, ['node_modules/prettier/bin/prettier.cjs', '--write', file], { cwd: process.env.CLAUDE_PROJECT_DIR })", '}'),
  bell: code('// Notification: rings the terminal bell through Claude Code.', "console.log(JSON.stringify({ terminalSequence: '\\x07' }))"),
  gate: code(
    '// Stop: sends Claude back to work while tests fail.',
    "import { spawnSync } from 'node:child_process'", ...STDIN, '',
    '// Already continuing because of this hook, so let it stop this time.',
    'if (input.stop_hook_active) process.exit(0)', '',
    "const run = spawnSync('pnpm test', { shell: true, encoding: 'utf8', cwd: process.env.CLAUDE_PROJECT_DIR })",
    'if (run.status !== 0) {',
    "  console.error('Tests fail. Fix them before you stop.\\n' + (run.stdout + run.stderr).slice(-2000))", '  process.exit(2)', '}'),
}

function hookConfig(rig: Rig, dir: string): Json {
  const run = (id: HookId, extra: Json = {}) => [{ type: 'command', command: 'node', args: [dir + id + '.mjs'], ...extra }]
  const table: Record<HookId, [event: string, entry: Json]> = {
    context: ['SessionStart', { hooks: run('context') }],
    guard: ['PreToolUse', { matcher: 'Bash', hooks: run('guard') }],
    format: ['PostToolUse', { matcher: 'Edit|Write', hooks: run('format') }],
    bell: ['Notification', { matcher: 'permission_prompt', hooks: run('bell') }],
    gate: ['Stop', { hooks: run('gate', { timeout: 300 }) }],
  }
  return Object.fromEntries(rig.hooks.map((id) => [table[id][0], [table[id][1]]]))
}

const front = (fields: Record<string, string | boolean | undefined>, body: string) =>
  '---\n' + Object.entries(fields).filter(([, v]) => v !== undefined).map(([k, v]) => k + ': ' + v).join('\n') + '\n---\n\n' + body + '\n'

const styleFile = (id: StyleId) => {
  const t = STYLE_TEXT[id]!
  return front({ name: id, description: t.description, 'keep-coding-instructions': true }, t.body)
}
const isCustomStyle = (rig: Rig) => STYLES.find((s) => s.id === rig.style)?.custom === true
const customTheme = (rig: Rig) => Object.keys(rig.theme.overrides).length > 0
const themeFile = (rig: Rig) => json({ name: rig.theme.name.trim() || 'My theme', base: rig.theme.base, overrides: rig.theme.overrides })
const skillFile = (rig: Rig, id: SkillId) =>
  front({ name: id, description: SKILL_TEXT[id].description, 'disable-model-invocation': rig.skills.call === 'manual' ? true : undefined }, SKILL_TEXT[id].body)
const agentFile = (rig: Rig, id: AgentId) => {
  const a = AGENT_TEXT[id]
  return front({ name: id, description: a.description, tools: a.tools, model: rig.agents.model, isolation: rig.agents.worktree ? 'worktree' : undefined, color: a.color }, a.body)
}
const mcpFile = (rig: Rig) => json({ mcpServers: Object.fromEntries(MCP.filter((m) => rig.mcp.includes(m.id)).map((m) => [m.id, MCP_JSON[m.id]])) })

const quote = (s: string) => "'" + s.replace(/[\\']/g, '\\$&').replace(/[\r\n]+/g, ' ') + "'"
function modFile(rig: Rig): string {
  const name = quote(modCommand(rig))
  return code(
    '// The count, shared by the hooks below.', 'let calls = 0', '',
    'export function register(on) {',
    '  // Adds the command when a session starts.',
    "  on('session.start', async ($, e, next) => {",
    '    await $.command.register({ name: ' + name + ", description: 'Show how many tool calls Claude has made' })",
    '    return next(e)', '  })', '',
    '  // Counts each tool call and asks for a redraw.',
    "  on('tool.call', async ($, e, next) => {", '    calls += 1', "    $.ui.invalidate('ui.render')", '    return next(e)', '  })', '',
    "  on('command.run', { command: " + name + ' }, async () => {', "    return { text: calls + ' tool calls since this mod loaded' }", '  })', '',
    '  // Keeps the normal spinner and adds the count after its word.',
    "  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {",
    '    return next({ ...e, props: { ...e.props, suffix: ' + quote(' ' + (rig.mods.label.trim() || 'tool calls') + ': ') + " + calls + '…' } })", '  })', '}')
}

/** Rebinding a key also frees the old one, so the preset does not keep firing. */
function keyMap(rig: Rig): Json {
  const out: Json = {}
  for (const a of KEY_ACTIONS) if (rig.keys[a.id] !== undefined && a.preset) out[a.preset] = null
  for (const a of KEY_ACTIONS) if (rig.keys[a.id]) out[rig.keys[a.id]!] = a.id
  return out
}

export function looseFiles(rig: Rig): OutFile[] {
  const out: OutFile[] = []
  const add = (root: OutFile['root'], path: string, text: string, ...parts: PartId[]) => out.push({ root, path, text, parts })

  const user: Json = {}
  const userParts = new Set<PartId>()
  const put = (part: PartId, fields: Json) => { Object.assign(user, fields); userParts.add(part) }
  const words = rig.spinner.set === 'custom' ? rig.spinner.words : SPINNER_SETS[rig.spinner.set].words
  const line = rig.statusline.on && rig.statusline.segments.length > 0
  if (customTheme(rig)) put('theme', { theme: 'custom:' + themeSlug(rig) })
  else if (rig.theme.base !== 'dark') put('theme', { theme: rig.theme.base })
  if (rig.model.id !== 'opus') put('model', { model: rig.model.id })
  if (rig.model.effort !== 'high' && rig.model.effort !== 'max') put('model', { effortLevel: rig.model.effort })
  if (rig.style !== 'Default') put('style', { outputStyle: rig.style })
  if (rig.mode !== 'default') put('mode', { permissions: { defaultMode: rig.mode } })
  if (line) put('statusline', { statusLine: { type: 'command', command: 'node ~/.claude/statusline.mjs' } })
  if (words.length) put('spinner', { spinnerVerbs: { mode: rig.spinner.mode, verbs: words } })
  if (!rig.spinner.tips) put('spinner', { spinnerTipsEnabled: false })
  if (rig.spinner.reduceMotion) put('spinner', { prefersReducedMotion: true })
  if (rig.credit.mode === 'off') put('credit', { attribution: { commit: '', pr: '', sessionUrl: false } })
  if (rig.credit.mode === 'custom') put('credit', { attribution: { commit: rig.credit.text, pr: rig.credit.text } })
  if (userParts.size) add('home', '.claude/settings.json', json(user), ...userParts)
  if (customTheme(rig)) add('home', '.claude/themes/' + themeSlug(rig) + '.json', themeFile(rig), 'theme')
  if (line) add('home', '.claude/statusline.mjs', statuslineScript(rig), 'statusline')
  if (isCustomStyle(rig)) add('home', '.claude/output-styles/' + slug(rig.style, 'style') + '.md', styleFile(rig.style), 'style')
  if (Object.keys(rig.keys).length) add('home', '.claude/keybindings.json', json({
    $schema: 'https://www.schemastore.org/claude-code-keybindings.json',
    bindings: [{ context: 'Chat', bindings: keyMap(rig) }],
  }), 'keys')

  const project: Json = {}
  const projectParts: PartId[] = []
  const rules = Object.fromEntries(Object.entries(rig.rules).filter(([, v]) => v.length))
  if (Object.keys(rules).length) { project.permissions = rules; projectParts.push('rules') }
  if (rig.sandbox.on) { project.sandbox = { enabled: true, autoAllowBashIfSandboxed: rig.sandbox.autoAllow, network: { allowedDomains: rig.sandbox.domains } }; projectParts.push('sandbox') }
  if (rig.hooks.length) { project.hooks = hookConfig(rig, '${CLAUDE_PROJECT_DIR}/.claude/hooks/'); projectParts.push('hooks') }
  if (projectParts.length) add('project', '.claude/settings.json', json(project), ...projectParts)

  const lines = MEMORY.filter((m) => rig.memory.includes(m.id) && m.id !== 'dates')
  if (lines.length) add('project', 'CLAUDE.md', '# House rules\n\n' + lines.map((m) => '- ' + m.text).join('\n') + '\n', 'memory')
  if (rig.memory.includes('dates')) add('project', '.claude/rules/dates.md', '---\npaths:\n  - "src/cart/**"\n---\n\n' + MEMORY.find((m) => m.id === 'dates')!.text + '\n', 'memory')
  for (const id of rig.hooks) add('project', '.claude/hooks/' + id + '.mjs', HOOK_SCRIPTS[id], 'hooks')
  for (const s of SKILLS) if (rig.skills.on.includes(s.id)) add('project', '.claude/skills/' + s.id + '/SKILL.md', skillFile(rig, s.id), 'skills')
  for (const a of AGENTS) if (rig.agents.on.includes(a.id)) add('project', '.claude/agents/' + a.id + '.md', agentFile(rig, a.id), 'agents')
  if (rig.mcp.length) add('project', '.mcp.json', mcpFile(rig), 'mcp')

  if (rig.mods.tally) {
    add('plugin', 'tally-mod/.claude-plugin/plugin.json', json({ name: 'tally-mod', version: '0.1.0', description: 'Counts tool calls beside the spinner' }), 'mods')
    add('plugin', 'tally-mod/hooks/hooks.json', json({ description: 'Tool call counter', modules: ['./register.js'] }), 'mods')
    add('plugin', 'tally-mod/hooks/register.js', modFile(rig), 'mods')
  }
  return out
}

/** The parts a plugin can carry, as one installable folder. */
export function pluginFiles(rig: Rig): OutFile[] {
  const out: OutFile[] = []
  const add = (path: string, text: string, ...parts: PartId[]) => out.push({ root: 'plugin', path: 'my-rig/' + path, text, parts })
  if (customTheme(rig)) add('themes/' + themeSlug(rig) + '.json', themeFile(rig), 'theme')
  if (isCustomStyle(rig)) add('output-styles/' + slug(rig.style, 'style') + '.md', styleFile(rig.style), 'style')
  for (const s of SKILLS) if (rig.skills.on.includes(s.id)) add('skills/' + s.id + '/SKILL.md', skillFile(rig, s.id), 'skills')
  for (const a of AGENTS) if (rig.agents.on.includes(a.id)) add('agents/' + a.id + '.md', agentFile(rig, a.id), 'agents')
  if (rig.hooks.length || rig.mods.tally) {
    const parts: PartId[] = [...(rig.hooks.length ? ['hooks' as const] : []), ...(rig.mods.tally ? ['mods' as const] : [])]
    add('hooks/hooks.json', json({
      description: 'Hooks from my rig',
      ...(rig.hooks.length ? { hooks: hookConfig(rig, '${CLAUDE_PLUGIN_ROOT}/hooks/') } : {}),
      ...(rig.mods.tally ? { modules: ['./register.js'] } : {}),
    }), ...parts)
  }
  for (const id of rig.hooks) add('hooks/' + id + '.mjs', HOOK_SCRIPTS[id], 'hooks')
  if (rig.mods.tally) add('hooks/register.js', modFile(rig), 'mods')
  if (rig.mcp.length) add('.mcp.json', mcpFile(rig), 'mcp')
  if (out.length) out.unshift({ root: 'plugin', path: 'my-rig/.claude-plugin/plugin.json', text: json({ name: 'my-rig', version: '0.1.0', description: 'My Claude Code setup' }), parts: [] })
  return out
}

/** Parts that stay behind when the setup is packed as a plugin. */
export function leftBehind(rig: Rig): PartId[] {
  const packed = new Set(pluginFiles(rig).flatMap((f) => f.parts))
  return [...new Set(looseFiles(rig).flatMap((f) => f.parts))].filter((p) => !packed.has(p))
}
