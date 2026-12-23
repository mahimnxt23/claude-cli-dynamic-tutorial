import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { SEGMENTS, SEPARATORS } from '../src/rig/catalog'
import { decide } from '../src/rig/decide'
import { HOOK_SCRIPTS, leftBehind, looseFiles, pluginFiles } from '../src/rig/files'
import { BUILDS, STOCK } from '../src/rig/presets'
import { segments, statuslineScript } from '../src/rig/statusline'
import type { Rig } from '../src/rig/types'

const dir = mkdtempSync(join(tmpdir(), 'rig-'))
const runScript = (name: string, text: string, input: unknown) => {
  const file = join(dir, name)
  writeFileSync(file, text)
  return spawnSync(process.execPath, [file], { input: JSON.stringify(input), encoding: 'utf8', cwd: dir })
}

describe('generated files', () => {
  test('a stock setup needs no files', () => expect(looseFiles(STOCK)).toEqual([]))

  test('the status line script prints exactly what the site shows', () => {
    const ids = SEGMENTS.map((s) => s.id).filter((id) => id !== 'branch')
    const rig: Rig = { ...STOCK, statusline: { on: true, segments: ids, separator: 'chevron', color: false } }
    const m = { dir: 'paper-lantern', branch: '', context: 42, cost: 1.239, seconds: 192, added: 12, removed: 3, limit: 23.5 }
    const input = {
      model: { display_name: 'Opus 5.6' }, effort: { level: 'high' }, workspace: { current_dir: 'C:\\code\\paper-lantern' }, output_style: { name: 'Default' },
      context_window: { used_percentage: 42 }, rate_limits: { five_hour: { used_percentage: 23.5 } },
      cost: { total_cost_usd: 1.239, total_duration_ms: 192000, total_lines_added: 12, total_lines_removed: 3 },
    }
    const run = runScript('status.mjs', statuslineScript(rig), input)
    expect(run.stderr).toBe('')
    expect(run.stdout.trimEnd()).toBe(segments(rig, m).map((s) => s.text).join(SEPARATORS.chevron.text))
  })
  test('the status line script survives missing data, with color and git', () => {
    const rig: Rig = { ...STOCK, statusline: { on: true, segments: SEGMENTS.map((s) => s.id), separator: 'pipe', color: true } }
    const run = runScript('status2.mjs', statuslineScript(rig), {})
    expect(run.status).toBe(0)
    expect(run.stdout).not.toMatch(/undefined|NaN/)
  })
  test('the guard hook blocks what the simulator says it blocks', () => {
    for (const command of ['rm -rf dist', 'rm -r x', 'git push --force', 'git push -f', 'git push', 'rm notes.txt', 'pnpm test']) {
      const run = runScript('guard.mjs', HOOK_SCRIPTS.guard, { tool_input: { command } })
      const sim = decide({ tool: 'Bash', arg: command }, { ...STOCK, hooks: ['guard'] }, 'default').by === 'hook'
      expect([command, run.status]).toEqual([command, sim ? 2 : 0])
    }
  })
  test('the other hooks run', () => {
    expect(runScript('context.mjs', HOOK_SCRIPTS.context, {}).status).toBe(0)
    expect(JSON.parse(runScript('bell.mjs', HOOK_SCRIPTS.bell, {}).stdout)).toEqual({ terminalSequence: '\x07' })
    expect(runScript('format.mjs', HOOK_SCRIPTS.format, { tool_input: { file_path: 'a.ts' } }).status).toBe(0)
    expect(runScript('gate.mjs', HOOK_SCRIPTS.gate, { stop_hook_active: true }).status).toBe(0)
  })
  test('every build writes valid JSON and unique paths', () => {
    for (const b of BUILDS) for (const files of [looseFiles(b.rig), pluginFiles(b.rig)]) {
      expect(new Set(files.map((f) => f.root + f.path)).size).toBe(files.length)
      for (const f of files) {
        if (f.path.endsWith('.json')) JSON.parse(f.text)
        expect(f.text).not.toMatch(/\[object/)
      }
    }
  })
  test('a hostile mod label cannot break out of the generated code', () => {
    const rig: Rig = { ...STOCK, mods: { tally: true, label: "a' + process.exit(1) + '\\", command: "x'y" } }
    const js = looseFiles(rig).find((f) => f.path.endsWith('register.js'))!.text
    expect(runScript('mod.mjs', js, {}).status).toBe(0)
    expect(js).toContain("name: 'x-y'")
  })
  test('permission rules cannot travel in a plugin', () => {
    expect(leftBehind({ ...STOCK, rules: { allow: ['Bash(ls *)'], ask: [], deny: [] } })).toEqual(['rules'])
  })
})
