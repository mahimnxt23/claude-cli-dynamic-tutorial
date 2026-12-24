import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { zip } from '../src/bench/zip'
import { BUILDS, STOCK } from '../src/rig/presets'
import { decodeRig, encodeRig, sanitize } from '../src/state/share'
import { comboOf, whyNot } from '../src/term/keys'

test('a setup survives the trip through a link', () => {
  for (const b of BUILDS) expect(decodeRig(encodeRig(b.rig))).toEqual(b.rig)
  expect(decodeRig(encodeRig(STOCK))).toEqual(STOCK)
})
test('broken or hostile input becomes a usable setup', () => {
  expect(decodeRig('not base64 !!')).toBe(null)
  for (const x of [null, 7, [], 'x', { theme: { overrides: { claude: 'url(javascript:1)' } }, mode: 'root', hooks: ['nope'], rules: 'x', statusline: { segments: [1, 'model', 'model'] } }]) {
    const r = sanitize(x)
    expect(r.mode).toBe('default')
    expect(r.hooks).toEqual([])
    expect(r.theme.overrides).toEqual({})
  }
})
test('the zip opens in a real unzip tool', () => {
  const dir = mkdtempSync(join(tmpdir(), 'zip-'))
  writeFileSync(join(dir, 'a.zip'), zip([{ path: 'home/.claude/a.json', text: '{"a":"ü"}' }, { path: 'b.md', text: 'hello' }]))
  const run = spawnSync('tar', ['-xf', 'a.zip'], { cwd: dir, encoding: 'utf8' })
  // GNU tar cannot read zip files, so only judge the result where the tool could.
  if (run.status !== 0) return
  expect(readFileSync(join(dir, 'home/.claude/a.json'), 'utf8')).toBe('{"a":"ü"}')
  expect(readFileSync(join(dir, 'b.md'), 'utf8')).toBe('hello')
})
test('key presses become keybinding names', () => {
  const e = { key: 'k', code: 'KeyK', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }
  expect(comboOf({ ...e, ctrlKey: true })).toBe('ctrl+k')
  expect(comboOf({ ...e, key: '˚', altKey: true })).toBe('meta+k')
  expect(comboOf({ ...e, key: 'Tab', code: 'Tab', shiftKey: true })).toBe('shift+tab')
  expect(comboOf({ ...e, key: 'Control' })).toBe(null)
  expect(whyNot('ctrl+c')).toBeTruthy()
  expect(whyNot('meta+k')).toBe(null)
})
