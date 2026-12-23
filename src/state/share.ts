import { AGENTS, BASES, EDITABLE, EFFORTS, HOOKS, KEY_ACTIONS, MCP, MEMORY, MODELS, MODES, SEGMENTS, SEPARATORS, SKILLS, SPINNER_SETS, STYLES } from '../rig/catalog'
import { STOCK } from '../rig/presets'
import type { Rig } from '../rig/types'

// A setup can arrive from a link or from old local storage, so nothing in it is trusted.

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const text = (v: unknown, fallback: string, max = 60) => (typeof v === 'string' ? v.replace(/[\x00-\x1f]/g, ' ').slice(0, max) : fallback)
const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const one = <T extends string>(v: unknown, from: readonly T[], fallback: T): T => (from.includes(v as T) ? (v as T) : fallback)
const many = <T extends string>(v: unknown, from: readonly T[]): T[] => (Array.isArray(v) ? [...new Set(v)].filter((x): x is T => from.includes(x as T)) : [])
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, max).map((x) => text(x, '', 120)) : [])
const ids = <T extends string>(xs: readonly { id: T }[]) => xs.map((x) => x.id)
const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[]
export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export function sanitize(input: unknown): Rig {
  const i = obj(input), S = STOCK
  const theme = obj(i.theme), line = obj(i.statusline), spin = obj(i.spinner), credit = obj(i.credit), rules = obj(i.rules)
  const box = obj(i.sandbox), skills = obj(i.skills), agents = obj(i.agents), model = obj(i.model), mods = obj(i.mods), bound = obj(i.keys)
  const overrides = obj(theme.overrides)
  return {
    theme: { name: text(theme.name, S.theme.name, 30), base: one(theme.base, keys(BASES), S.theme.base), overrides: Object.fromEntries(EDITABLE.filter((e) => isHex(overrides[e.token])).map((e) => [e.token, overrides[e.token]])) },
    statusline: { on: flag(line.on, S.statusline.on), segments: line.segments === undefined ? S.statusline.segments : many(line.segments, ids(SEGMENTS)), separator: one(line.separator, keys(SEPARATORS), S.statusline.separator), color: flag(line.color, true) },
    spinner: { set: one(spin.set, keys(SPINNER_SETS), 'stock'), mode: one(spin.mode, ['append', 'replace'], S.spinner.mode), words: spin.words === undefined ? S.spinner.words : list(spin.words, 12).map((w) => w.slice(0, 30)), tips: flag(spin.tips, true), reduceMotion: flag(spin.reduceMotion, false) },
    style: one(i.style, ids(STYLES), 'Default'),
    memory: many(i.memory, ids(MEMORY)),
    credit: { mode: one(credit.mode, ['standard', 'off', 'custom'], 'standard'), text: text(credit.text, S.credit.text, 80) },
    mode: one(i.mode, ids(MODES), 'default'),
    rules: { allow: list(rules.allow, 20), ask: list(rules.ask, 20), deny: list(rules.deny, 20) },
    sandbox: { on: flag(box.on, false), autoAllow: flag(box.autoAllow, false), domains: box.domains === undefined ? S.sandbox.domains : list(box.domains, 12) },
    hooks: many(i.hooks, ids(HOOKS)),
    skills: { on: many(skills.on, ids(SKILLS)), call: one(skills.call, ['both', 'manual'], 'both') },
    agents: { on: many(agents.on, ids(AGENTS)), model: one(agents.model, ['inherit', 'haiku', 'sonnet'], 'inherit'), worktree: flag(agents.worktree, false) },
    mcp: many(i.mcp, ids(MCP)),
    model: { id: one(model.id, ids(MODELS), 'opus'), effort: one(model.effort, EFFORTS, 'high') },
    keys: Object.fromEntries(KEY_ACTIONS.filter((a) => bound[a.id] === null || (typeof bound[a.id] === 'string' && /^[a-z0-9+=\-\[\]\\;',./`]{1,24}$/.test(bound[a.id] as string))).map((a) => [a.id, bound[a.id]])),
    mods: { tally: flag(mods.tally, false), label: text(mods.label, S.mods.label, 24), command: text(mods.command, S.mods.command, 24) },
  }
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

/** Only carries what differs from a stock setup, which keeps links short. */
export function encodeRig(rig: Rig): string {
  const diff = Object.fromEntries(Object.entries(rig).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(STOCK[k as keyof Rig])))
  return b64(JSON.stringify(diff))
}
export function decodeRig(s: string): Rig | null {
  try { return sanitize(JSON.parse(unb64(s))) } catch { return null }
}
