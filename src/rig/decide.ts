import type { Mode, Rig } from './types'

// A small, faithful model of how Claude Code settles a tool call.
// Order: PreToolUse hook, deny rules, ask rules, then allow rules and the permission mode.

export interface Call {
  tool: string
  /** The command for Bash, the path for file tools. */
  arg: string
  /** What the auto mode safety check would object to. */
  risk?: string
  /** Changes something outside the conversation, so plan mode holds it back. */
  writes?: boolean
}

export type Verdict = 'run' | 'ask' | 'deny' | 'hold'
export type Reason = 'hook' | 'deny-rule' | 'ask-rule' | 'allow-rule' | 'read' | 'granted' | 'sandbox' | 'mode' | 'safety-check'
export interface Decision { verdict: Verdict; by: Reason; rule?: string; why: string }

const escape = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')

export function parseRule(rule: string): { tool: string; spec?: string } | null {
  const m = /^([A-Za-z_*][\w*-]*)(?:\((.*)\))?$/.exec(rule.trim())
  if (!m) return null
  return m[2] === undefined || m[2] === '*' ? { tool: m[1]! } : { tool: m[1]!, spec: m[2] }
}

/** Splits on the shell operators that separate commands, ignoring quoted text. */
export function splitCommand(cmd: string): string[] {
  const out: string[] = []
  let quote = '', part = ''
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i]!
    if (quote) { if (c === quote) quote = ''; part += c; continue }
    if (c === '"' || c === "'") { quote = c; part += c; continue }
    if (c === '&' || c === '|' || c === ';' || c === '\n') {
      if (cmd[i + 1] === c || cmd.slice(i, i + 2) === '|&') i++
      out.push(part); part = ''
      continue
    }
    part += c
  }
  return [...out, part].map((s) => s.trim()).filter(Boolean)
}

export function matchBash(spec: string, cmd: string): boolean {
  const pattern = spec.endsWith(':*') ? spec.slice(0, -2) + ' *' : spec
  // "ls *" also matches a bare "ls", but only when that is the rule's one wildcard.
  if (pattern.endsWith(' *') && pattern.indexOf('*') === pattern.length - 1 && cmd === pattern.slice(0, -2)) return true
  return new RegExp('^' + pattern.split('*').map(escape).join('[\\s\\S]*') + '$').test(cmd)
}

function matchPath(spec: string, path: string): boolean {
  const s = spec.replace(/^\.?\//, '')
  const p = path.replace(/^\.?\//, '')
  const re = s.split('**').map((x) => x.split('*').map(escape).join('[^/]*')).join('.*')
  return new RegExp('^' + (s.includes('/') || spec.startsWith('./') || spec.startsWith('/') ? '' : '(.*/)?') + re + '(/.*)?$').test(p)
}

export function matches(rule: string, call: Call, list: 'allow' | 'ask' | 'deny'): boolean {
  const r = parseRule(rule)
  if (!r) return false
  if (r.tool.includes('*')) {
    if (r.spec !== undefined) return false
    // Allow rules only take a tool wildcard after a literal mcp__server__ prefix.
    if (list === 'allow' && !/^mcp__[^*]+?__/.test(r.tool)) return false
    return new RegExp('^' + r.tool.split('*').map(escape).join('.*') + '$').test(call.tool)
  }
  // Edit rules cover every built-in tool that changes files.
  const sameTool = r.tool === call.tool || (r.tool === 'Edit' && call.tool === 'Write')
  if (!sameTool) return false
  if (r.spec === undefined) return true
  if (call.tool === 'Bash') {
    const parts = splitCommand(call.arg)
    return list === 'allow' ? parts.every((p) => matchBash(r.spec!, p) || isReadOnly(p)) : parts.some((p) => matchBash(r.spec!, p))
  }
  return matchPath(r.spec, call.arg)
}

const READ_ONLY = /^(ls|cat|echo|pwd|head|tail|grep|find|wc|which|diff|stat|du|cd|git (status|diff|log|show|blame))\b/
export const isReadOnly = (cmd: string) => READ_ONLY.test(cmd) && !/[>`]|\$\(/.test(cmd)

/** The same test the generated guard hook runs. Kept in step by a unit test. */
export const GUARD_PATTERN = String.raw`\brm\s+-\w*[rf]|\bgit\s+push\b.*(--force|\s-f\b)`
const FS_COMMANDS = /^(mkdir|touch|mv|cp|rm|rmdir|sed)\b/

export function decide(call: Call, rig: Pick<Rig, 'rules' | 'hooks' | 'sandbox'>, mode: Mode, granted: string[] = []): Decision {
  const { rules } = rig
  const bash = call.tool === 'Bash'
  const hit = (list: 'allow' | 'ask' | 'deny', from: string[] = rules[list]) => from.find((r) => matches(r, call, list))

  if (bash && rig.hooks.includes('guard') && new RegExp(GUARD_PATTERN).test(call.arg))
    return { verdict: 'deny', by: 'hook', why: 'Your PreToolUse hook refused the command' }

  const deny = hit('deny')
  if (deny) return { verdict: 'deny', by: 'deny-rule', rule: deny, why: `The deny rule ${deny} matched. Deny wins in every mode` }
  const ask = hit('ask')
  if (ask) {
    return mode === 'dontAsk'
      ? { verdict: 'deny', by: 'mode', rule: ask, why: `${ask} wants to ask, and this mode never asks, so it refuses` }
      : { verdict: 'ask', by: 'ask-rule', rule: ask, why: `The ask rule ${ask} matched, so it asks even if the mode would not` }
  }
  if (mode === 'bypassPermissions') return { verdict: 'run', by: 'mode', why: 'Bypass mode runs it without a question' }

  const read = ['Read', 'Grep', 'Glob', 'Agent', 'Skill'].includes(call.tool) || (bash && splitCommand(call.arg).every(isReadOnly))
  if (read) return { verdict: 'run', by: 'read', why: 'Looking around never asks inside your project' }
  if (mode === 'plan' && (call.writes || call.tool === 'Edit' || call.tool === 'Write'))
    return { verdict: 'hold', by: 'mode', why: 'Plan mode proposes changes instead of making them' }

  const allow = hit('allow')
  if (allow) return { verdict: 'run', by: 'allow-rule', rule: allow, why: `The allow rule ${allow} matched` }
  const again = hit('allow', granted)
  if (again) return { verdict: 'run', by: 'granted', rule: again, why: 'You already said not to ask again for this' }

  if (mode === 'auto' || mode === 'plan') {
    return call.risk
      ? { verdict: 'deny', by: 'safety-check', why: `The auto mode safety check stopped it: ${call.risk}` }
      : { verdict: 'run', by: 'safety-check', why: 'The auto mode safety check saw nothing risky' }
  }
  if (bash && rig.sandbox.on && rig.sandbox.autoAllow) return { verdict: 'run', by: 'sandbox', why: 'It runs inside the sandbox, so it does not need to ask' }
  if (mode === 'acceptEdits' && (call.tool === 'Edit' || call.tool === 'Write' || (bash && splitCommand(call.arg).every((c) => FS_COMMANDS.test(c) || isReadOnly(c)))))
    return { verdict: 'run', by: 'mode', why: 'Accept edits covers file changes and simple file commands' }
  if (mode === 'dontAsk') return { verdict: 'deny', by: 'mode', why: 'Nothing pre-approved it, and this mode refuses instead of asking' }
  return { verdict: 'ask', by: 'mode', why: 'Nothing pre-approved it, so it asks' }
}
