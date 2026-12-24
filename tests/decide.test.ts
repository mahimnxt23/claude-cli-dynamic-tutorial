import { describe, expect, test } from 'vitest'
import { decide, matchBash, matches, splitCommand } from '../src/rig/decide'
import { STOCK } from '../src/rig/presets'
import type { Mode, Rig } from '../src/rig/types'

const bash = (arg: string, extra = {}) => ({ tool: 'Bash', arg, ...extra })
const rig = (rules: Partial<Rig['rules']> = {}, rest: Partial<Rig> = {}): Rig => ({ ...STOCK, ...rest, rules: { allow: [], ask: [], deny: [], ...rules } })
const MODES: Mode[] = ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions']

describe('bash rules, using the examples from the permissions docs', () => {
  test.each([
    ['npm run build', 'npm run build', true], ['npm run build', 'npm run build --watch', false],
    ['npm run *', 'npm run', true], ['npm run *', 'npm install', false],
    ['git log * main', 'git log --oneline main', true], ['git log * main', 'git log main', false],
    ['* --version', 'node --version', true], ['ls *', 'lsof', false], ['ls *', 'ls', true], ['ls*', 'lsof', true],
    ['* --help *', 'npm --help x', true], ['* --help *', 'npm --help', false], ['ls:*', 'ls -la', true], ['git:* push', 'git x push', false],
  ])('%s against %s is %s', (spec, cmd, want) => expect(matchBash(spec, cmd)).toBe(want))

  test('compound commands need every part allowed, and any part can be denied', () => {
    expect(matches('Bash(npm test *)', bash('git status && npm test'), 'allow')).toBe(true)
    expect(matches('Bash(npm test *)', bash('npm test && curl x'), 'allow')).toBe(false)
    expect(matches('Bash(curl *)', bash('npm test && curl x'), 'deny')).toBe(true)
    expect(splitCommand('echo "a && b" | wc -l')).toEqual(['echo "a && b"', 'wc -l'])
  })
  test('an allow rule needs a server before a tool wildcard', () => {
    const call = { tool: 'mcp__github__issue_read', arg: '' }
    expect(matches('mcp__github__*', call, 'allow')).toBe(true)
    expect(matches('mcp__*', call, 'allow')).toBe(false)
    expect(matches('mcp__*', call, 'deny')).toBe(true)
  })
  test('path rules', () => {
    expect(matches('Read(./.env)', { tool: 'Read', arg: '.env' }, 'deny')).toBe(true)
    expect(matches('Read(./.env)', { tool: 'Read', arg: 'src/a.ts' }, 'deny')).toBe(false)
    expect(matches('Edit(src/**)', { tool: 'Write', arg: 'src/a/b.ts' }, 'allow')).toBe(true)
  })
})

describe('who gets asked', () => {
  test('deny wins in every mode, even against a matching allow rule', () => {
    const r = rig({ allow: ['Bash(git push *)'], deny: ['Bash(git push *)'] })
    for (const m of MODES) expect(decide(bash('git push'), r, m).verdict).toBe('deny')
  })
  test('an ask rule still asks in auto and bypass, and is refused where nothing may ask', () => {
    const r = rig({ ask: ['Bash(git push *)'], allow: ['Bash(git push *)'] })
    expect(decide(bash('git push'), r, 'auto').verdict).toBe('ask')
    expect(decide(bash('git push'), r, 'bypassPermissions').verdict).toBe('ask')
    expect(decide(bash('git push'), r, 'dontAsk').verdict).toBe('deny')
  })
  test('modes on a plain command, an edit, a read and a force push', () => {
    const verdicts = (c: Parameters<typeof decide>[0]) => MODES.map((m) => decide(c, rig(), m).verdict)
    expect(verdicts(bash('pnpm test'))).toEqual(['ask', 'ask', 'run', 'run', 'deny', 'run'])
    expect(verdicts({ tool: 'Edit', arg: 'a.ts', writes: true })).toEqual(['ask', 'run', 'hold', 'run', 'deny', 'run'])
    expect(verdicts({ tool: 'Read', arg: 'a.ts' })).toEqual(Array(6).fill('run'))
    expect(verdicts(bash('git push --force', { risk: 'force push' }))).toEqual(['ask', 'ask', 'deny', 'deny', 'deny', 'run'])
  })
  test('the guard hook blocks in bypass mode too', () => {
    const r = rig({}, { hooks: ['guard'] })
    expect(decide(bash('rm -rf dist'), r, 'bypassPermissions').by).toBe('hook')
    expect(decide(bash('git push --force-with-lease'), r, 'auto').by).toBe('hook')
    expect(decide(bash('git push'), r, 'auto').verdict).toBe('run')
  })
  test('the sandbox only skips prompts when auto-allow is on', () => {
    const on = (autoAllow: boolean) => rig({}, { sandbox: { on: true, autoAllow, domains: [] } })
    expect(decide(bash('pnpm test'), on(false), 'default').verdict).toBe('ask')
    expect(decide(bash('pnpm test'), on(true), 'default').by).toBe('sandbox')
  })
})
