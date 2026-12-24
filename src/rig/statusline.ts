import { MODELS, SEPARATORS } from './catalog'
import type { Rig, SegmentId } from './types'

// Each segment exists twice: once as the text the site draws, once as the code in the generated script.
// tests/files.test.ts runs the script and checks that both print the same line.

export interface Metrics {
  dir: string; branch: string; context: number; cost: number; seconds: number
  added: number; removed: number; limit: number
}
export type Ink = 'cyan' | 'green' | 'yellow' | 'red' | 'magenta' | 'blue' | 'dim'
export interface Seg { id: SegmentId; text: string; ink: Ink }

const heat = (n: number): Ink => (n >= 80 ? 'red' : n >= 50 ? 'yellow' : 'green')
export const bar = (n: number) => { const f = Math.round(n / 12.5); return '█'.repeat(f) + '░'.repeat(8 - f) }
const clock = (s: number) => Math.floor(s / 60) + 'm ' + Math.floor(s % 60) + 's'

export function segments(rig: Rig, m: Metrics): Seg[] {
  const model = MODELS.find((x) => x.id === rig.model.id)!
  const all: Record<SegmentId, Omit<Seg, 'id'>> = {
    model: { text: model.display, ink: 'cyan' },
    effort: { text: rig.model.effort, ink: 'dim' },
    dir: { text: m.dir, ink: 'blue' },
    branch: { text: m.branch, ink: 'magenta' },
    context: { text: bar(m.context) + ' ' + Math.floor(m.context) + '%', ink: heat(m.context) },
    cost: { text: '$' + m.cost.toFixed(2), ink: 'yellow' },
    duration: { text: clock(m.seconds), ink: 'dim' },
    lines: { text: '+' + m.added + ' -' + m.removed, ink: 'green' },
    limits: { text: '5h ' + Math.floor(m.limit) + '%', ink: heat(m.limit) },
    style: { text: rig.style, ink: 'dim' },
  }
  return rig.statusline.segments.map((id) => ({ id, ...all[id] }))
}

const CODE: Record<SegmentId, string> = {
  model: "paint('cyan', s.model?.display_name)",
  effort: "paint('dim', s.effort?.level)",
  dir: "paint('blue', (s.workspace?.current_dir ?? s.cwd ?? '').split(/[\\\\/]/).pop())",
  branch: "paint('magenta', branch())",
  context: "paint(heat(used), bar(used) + ' ' + Math.floor(used) + '%')",
  cost: "paint('yellow', '$' + (s.cost?.total_cost_usd ?? 0).toFixed(2))",
  duration: "paint('dim', clock((s.cost?.total_duration_ms ?? 0) / 1000))",
  lines: "paint('green', '+' + (s.cost?.total_lines_added ?? 0) + ' -' + (s.cost?.total_lines_removed ?? 0))",
  limits: "limit === undefined ? '' : paint(heat(limit), '5h ' + Math.floor(limit) + '%')",
  style: "paint('dim', s.output_style?.name)",
}

export function statuslineScript(rig: Rig): string {
  const { segments: ids, separator, color } = rig.statusline
  const uses = (...x: SegmentId[]) => x.some((i) => ids.includes(i))
  return [
    '// Claude Code sends session data as JSON on stdin and shows what this prints.',
    ...(uses('branch') ? ["import { execFileSync } from 'node:child_process'"] : []),
    "import { readFileSync } from 'node:fs'",
    '',
    "const s = JSON.parse(readFileSync(0, 'utf8'))",
    ...(color ? [
      'const INK = { cyan: 36, green: 32, yellow: 33, red: 31, magenta: 35, blue: 34, dim: 2 }',
      "const paint = (ink, text) => (text ? '\\x1b[' + INK[ink] + 'm' + text + '\\x1b[0m' : '')",
    ] : ["const paint = (ink, text) => text ?? ''"]),
    ...(uses('context', 'limits') ? ["const heat = (n) => (n >= 80 ? 'red' : n >= 50 ? 'yellow' : 'green')"] : []),
    ...(uses('context') ? [
      'const used = s.context_window?.used_percentage ?? 0',
      "const bar = (n) => { const f = Math.round(n / 12.5); return '█'.repeat(f) + '░'.repeat(8 - f) }",
    ] : []),
    ...(uses('limits') ? ['const limit = s.rate_limits?.five_hour?.used_percentage'] : []),
    ...(uses('duration') ? ["const clock = (t) => Math.floor(t / 60) + 'm ' + Math.floor(t % 60) + 's'"] : []),
    ...(uses('branch') ? [
      'const branch = () => {',
      "  try { return execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() }",
      "  catch { return '' }",
      '}',
    ] : []),
    '',
    'const parts = [',
    ...ids.map((id) => '  ' + CODE[id] + ','),
    ']',
    'console.log(parts.filter(Boolean).join(' + JSON.stringify(SEPARATORS[separator].text) + '))',
    '',
  ].join('\n')
}
