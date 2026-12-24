import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import {
  AGENTS, BASE_LABEL, BASES, DEFAULT_CREDIT, EDITABLE, EFFORTS, HOOKS, KEY_ACTIONS, MCP, MEMORY, MODELS, MODES, RULE_IDEAS,
  SEGMENTS, SEPARATORS, SKILLS, SPINNER_SETS, STYLES, SWATCHES, THEME_PRESETS, isLight,
} from '../rig/catalog'
import { decide, parseRule } from '../rig/decide'
import type { AgentModel, BaseTheme, KeyAction, PartId, Rig, SegmentId, Separator, SpinnerSet, TaskId, Token } from '../rig/types'
import { useRig } from '../state/rig'
import { isHex } from '../state/share'
import { careful, comboOf, prettyKey, whyNot } from '../term/keys'
import { Choices, Field, Segmented, Select, Switch, useDismiss, useFlip } from '../ui/controls'
import { Icon } from '../ui/Icon'

const flip = <T,>(xs: T[], x: T, on: boolean) => (on ? [...xs.filter((y) => y !== x), x] : xs.filter((y) => y !== x))
const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="group"><h2>{title}</h2>{children}</section>

/** suggest() asks the bench to show the task where a choice is visible. */
interface PanelProps { suggest: (task: TaskId) => void }

/* ---------- look ---------- */

function ColorPick({ token, label, where }: { token: Token; label: string; where: string }) {
  const { rig, set } = useRig()
  const [open, setOpen] = useState(false)
  const [hex, setHex] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const own = rig.theme.overrides[token]
  const now = own ?? BASES[rig.theme.base][token]
  const put = (v: string | undefined) => set('theme', (t) => {
    const overrides = { ...t.overrides }
    if (v) overrides[token] = v; else delete overrides[token]
    return { ...t, name: THEME_PRESETS.some((p) => p.name === t.name) ? 'My theme' : t.name, overrides }
  })
  return (
    <div className="color" ref={ref} onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); ref.current?.querySelector('button')?.focus() } }}>
      <button type="button" className="row color-button" aria-expanded={open} onClick={() => { setHex(now); setOpen(!open) }}>
        <span className="chip" style={{ background: now }} />
        <span className="row-text"><span className="row-label">{label}</span><span className="row-line">{where}</span></span>
        <code>{own ?? 'from base'}</code>
      </button>
      {open && (
        <div className="popover" role="group" aria-label={label + ' color'}>
          <div className="swatches">{SWATCHES.map((c) => <button type="button" key={c} style={{ background: c }} aria-label={c} aria-pressed={c === now} onClick={() => { put(c); setHex(c) }} />)}</div>
          <Field label="Hex color" mono value={hex} max={7} onChange={(v) => { setHex(v); if (isHex(v)) put(v.toLowerCase()) }}
            action={<button type="button" className="btn quiet" disabled={!own} onClick={() => { put(undefined); setHex(BASES[rig.theme.base][token]) }}>Use base</button>} />
          {hex !== '' && !isHex(hex) && <p className="hint bad">Write six digits after a #, like #a78bfa.</p>}
        </div>
      )}
    </div>
  )
}

function Theme() {
  const { rig, set } = useRig()
  return (
    <>
      <Group title="Start from">
        <div className="themes">
          {THEME_PRESETS.map((t) => {
            const c = { ...BASES[t.base], ...t.overrides }
            return (
              <button type="button" key={t.name} aria-pressed={rig.theme.name === t.name} onClick={() => set('theme', t)}
                style={{ '--bg': isLight(t.base) ? '#fbfaf6' : '#181715', '--fg': c.text, '--c': c.claude, '--b': c.promptBorder, '--u': c.userMessageBackground } as CSSProperties}>
                <span className="mini" aria-hidden="true"><i /><i /><i /></span>{t.name}
              </button>
            )
          })}
        </div>
      </Group>
      <Group title="Base and name">
        <div className="pair">
          <Select label="Base theme" value={rig.theme.base} onChange={(base) => set('theme', (t) => ({ ...t, base }))} options={(Object.keys(BASE_LABEL) as BaseTheme[]).map((b) => ({ value: b, label: BASE_LABEL[b] }))} />
          <Field label="Theme name" value={rig.theme.name} max={30} onChange={(name) => set('theme', (t) => ({ ...t, name }))} />
        </div>
      </Group>
      <Group title="Colors">{EDITABLE.map((e) => <ColorPick key={e.token} {...e} />)}</Group>
    </>
  )
}

function StatusLinePanel() {
  const { rig, set } = useRig()
  const { segments, on } = rig.statusline
  const list = useFlip<HTMLOListElement>(segments.join())
  const drag = useRef<SegmentId | null>(null)
  const [held, setHeld] = useState<SegmentId | null>(null)
  const put = (next: SegmentId[]) => set('statusline', (s) => ({ ...s, on: next.length > 0, segments: next }))
  const move = (id: SegmentId, to: number) => {
    const next = segments.filter((s) => s !== id)
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id)
    if (next.join() !== segments.join()) put(next)
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current || !list.current) return
    const y = e.clientY - list.current.getBoundingClientRect().top
    move(drag.current, Math.max(0, Math.min(segments.length - 1, Math.floor(y / (list.current.offsetHeight / segments.length)))))
  }
  const onKey = (id: SegmentId) => (e: KeyboardEvent) => {
    const i = segments.indexOf(id)
    if (e.key === 'ArrowUp') { e.preventDefault(); move(id, i - 1) }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(id, i + 1) }
  }
  const off = SEGMENTS.filter((s) => !segments.includes(s.id))
  return (
    <>
      <Switch label="Show a status line" line="Off until you set one up" checked={on} onChange={(v) => set('statusline', (s) => ({ ...s, on: v, segments: v && !s.segments.length ? ['model', 'context'] : s.segments }))} />
      <Group title="Order">
        {segments.length === 0 && <p className="hint">Nothing here yet. Add a piece below.</p>}
        <ol className="sorter" ref={list}>
          {segments.map((id) => {
            const s = SEGMENTS.find((x) => x.id === id)!
            return (
              <li key={id} data-key={id} data-held={held === id || undefined}>
                <button type="button" className="grip" aria-label={`Move ${s.label}. Use the up and down arrow keys`} onKeyDown={onKey(id)}
                  onPointerDown={(e) => { drag.current = id; setHeld(id); e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={onMove}
                  onPointerUp={() => { drag.current = null; setHeld(null) }} onPointerCancel={() => { drag.current = null; setHeld(null) }}><Icon name="grip" /></button>
                <span className="row-text"><span className="row-label">{s.label}</span><code className="row-line">{s.field}</code></span>
                <button type="button" className="icon-btn" aria-label={'Remove ' + s.label} onClick={() => put(segments.filter((x) => x !== id))}><Icon name="x" size={14} /></button>
              </li>
            )
          })}
        </ol>
        {off.length > 0 && <div className="pills">{off.map((s) => <button type="button" className="pill" key={s.id} onClick={() => put([...segments, s.id])}><Icon name="plus" size={13} />{s.label}</button>)}</div>}
      </Group>
      <Group title="Finish">
        <Segmented label="Separator" value={rig.statusline.separator} onChange={(separator) => set('statusline', (s) => ({ ...s, separator }))} options={(Object.keys(SEPARATORS) as Separator[]).map((k) => ({ value: k, label: SEPARATORS[k].label }))} />
        <Switch label="Colors" line="The context bar turns yellow at 50% and red at 80%" checked={rig.statusline.color} onChange={(color) => set('statusline', (s) => ({ ...s, color }))} />
      </Group>
    </>
  )
}

function SpinnerPanel() {
  const { rig, set } = useRig()
  const [word, setWord] = useState('')
  const s = rig.spinner
  const add = () => { const w = word.trim(); if (w && !s.words.includes(w) && s.words.length < 12) set('spinner', { ...s, words: [...s.words, w] }); setWord('') }
  return (
    <>
      <Group title="Words">
        <Choices label="Word list" value={s.set} onChange={(v) => set('spinner', { ...s, set: v })}
          options={(Object.keys(SPINNER_SETS) as SpinnerSet[]).map((k) => ({ value: k, label: SPINNER_SETS[k].label, hint: k === 'stock' ? 'What everybody else sees' : k === 'custom' ? 'Write the list yourself' : SPINNER_SETS[k].words.slice(0, 2).join(', ') }))} />
      </Group>
      {s.set === 'custom' && (
        <Group title="Your list">
          <div className="pills">{s.words.map((w) => <span className="pill" key={w}>{w}<button type="button" aria-label={'Remove ' + w} onClick={() => set('spinner', { ...s, words: s.words.filter((x) => x !== w) })}><Icon name="x" size={12} /></button></span>)}</div>
          <Field label="New word" hideLabel placeholder="Reticulating splines" value={word} max={30} onChange={setWord} onEnter={add} action={<button type="button" className="btn" onClick={add} disabled={!word.trim()}>Add word</button>} />
        </Group>
      )}
      <Group title="Behavior">
        {s.set !== 'stock' && <Segmented label="Built-in words" value={s.mode} onChange={(mode) => set('spinner', { ...s, mode })} options={[{ value: 'replace', label: 'Replace them' }, { value: 'append', label: 'Mix with them' }]} />}
        <Switch label="Tips under the spinner" checked={s.tips} onChange={(tips) => set('spinner', { ...s, tips })} />
        <Switch label="Reduce motion" line="Stops the spinner and the shimmer" checked={s.reduceMotion} onChange={(reduceMotion) => set('spinner', { ...s, reduceMotion })} />
      </Group>
    </>
  )
}

/* ---------- voice ---------- */

function StylePanel() {
  const { rig, set } = useRig()
  return <Group title="Style"><Choices label="Output style" value={rig.style} onChange={(v) => set('style', v)} options={STYLES.map((s) => ({ value: s.id, label: s.id, hint: s.line, aside: s.custom ? <span className="tag">Custom file</span> : undefined }))} /></Group>
}
function MemoryPanel() {
  const { rig, set } = useRig()
  return (
    <Group title="House rules">
      {MEMORY.map((m) => <Switch key={m.id} label={m.label} line={<>{m.text}<em>{m.effect}</em></>} checked={rig.memory.includes(m.id)} onChange={(on) => set('memory', (x) => flip(x, m.id, on))} />)}
    </Group>
  )
}
function Credit() {
  const { rig, set } = useRig()
  return (
    <Group title="Trailer">
      <Choices label="Commit credit" value={rig.credit.mode} onChange={(mode) => set('credit', (c) => ({ mode, text: c.text || 'Assisted-by: Claude Code' }))} options={[
        { value: 'standard', label: 'Standard', hint: DEFAULT_CREDIT }, { value: 'custom', label: 'Your own', hint: 'Any line you like' }, { value: 'off', label: 'Off', hint: 'No trailer and no line in pull requests' } ]} />
      {rig.credit.mode === 'custom' && <Field label="Your trailer" value={rig.credit.text} max={80} onChange={(text) => set('credit', { mode: 'custom', text })} />}
    </Group>
  )
}

/* ---------- control ---------- */

function ModePanel() {
  const { rig, set } = useRig()
  return <Group title="Start sessions in"><Choices label="Permission mode" value={rig.mode} onChange={(v) => set('mode', v)} options={MODES.map((m) => ({ value: m.id, label: m.label, hint: m.line, aside: <code className="tag">{m.id}</code> }))} /></Group>
}

const VERDICT = { run: 'Runs', ask: 'Asks you', deny: 'Refused', hold: 'Held for the plan' } as const
type ListName = keyof Rig['rules']
function Rules({ suggest }: PanelProps) {
  const { rig, set } = useRig()
  const [list, setList] = useState<ListName>('deny')
  const [rule, setRule] = useState('')
  const [cmd, setCmd] = useState('git push --force')
  const bad = rule.trim() !== '' && !parseRule(rule)
  const add = (l: ListName, r: string) => { if (parseRule(r)) set('rules', (x) => ({ ...x, [l]: flip(x[l], r.trim(), true) })) }
  const has = (Object.entries(rig.rules) as [ListName, string[]][]).filter(([, v]) => v.length)
  const verdict = decide({ tool: 'Bash', arg: cmd.trim(), risk: /push.*(--force|-f\b)/.test(cmd) ? 'force push' : undefined, writes: /^git (push|commit)|^rm /.test(cmd) }, rig, rig.mode)
  return (
    <>
      <Group title="Your rules">
        {has.length === 0 && <p className="hint">No rules yet, so the permission mode decides everything.</p>}
        {has.map(([l, rs]) => rs.map((r) => (
          <div className="rule" key={l + r} data-list={l}><span className="rule-list">{l}</span><code>{r}</code>
            <button type="button" className="icon-btn" aria-label={'Remove ' + r} onClick={() => set('rules', (x) => ({ ...x, [l]: x[l].filter((y) => y !== r) }))}><Icon name="x" size={14} /></button></div>
        )))}
        <Segmented label="New rule" value={list} onChange={setList} options={[{ value: 'allow', label: 'Allow' }, { value: 'ask', label: 'Ask' }, { value: 'deny', label: 'Deny' }]} />
        <Field label="Rule" hideLabel mono placeholder="Bash(npm run *)" value={rule} onChange={setRule} onEnter={() => { if (!bad && rule.trim()) { add(list, rule); setRule('') } }}
          action={<button type="button" className="btn" disabled={bad || !rule.trim()} onClick={() => { add(list, rule); setRule('') }}>Add rule</button>} />
        {bad && <p className="hint bad">Write a tool name, then an optional pattern in parentheses, like Bash(git push *).</p>}
      </Group>
      <Group title="Try one">
        <div className="pills">{RULE_IDEAS.filter((i) => !rig.rules[i.list].includes(i.rule)).map((i) => (
          <button type="button" className="pill" key={i.rule} onClick={() => { add(i.list, i.rule); suggest(i.rule.startsWith('Read') ? 'probe' : 'ship') }}><Icon name="plus" size={13} />{i.why}</button>
        ))}</div>
      </Group>
      <Group title="Test a command">
        <Field label="Command" hideLabel mono value={cmd} onChange={setCmd} />
        {cmd.trim() && <p className="verdict" data-v={verdict.verdict} role="status"><b>{VERDICT[verdict.verdict]}</b>{verdict.why}.</p>}
      </Group>
    </>
  )
}

function Sandbox() {
  const { rig, set } = useRig()
  const [host, setHost] = useState('')
  const s = rig.sandbox
  const add = (h: string) => { const v = h.trim().toLowerCase(); if (v && !s.domains.includes(v)) set('sandbox', { ...s, domains: [...s.domains, v] }); setHost('') }
  return (
    <>
      <Group title="Fence">
        <Switch label="Sandbox shell commands" line="Writes stay in the project, network stays on your list" checked={s.on} onChange={(on) => set('sandbox', { ...s, on })} />
        <Switch label="Skip prompts inside the fence" line="Sandboxed commands run without asking" checked={s.autoAllow} onChange={(autoAllow) => set('sandbox', { ...s, autoAllow, on: autoAllow || s.on })} />
      </Group>
      <Group title="Hosts commands may reach">
        <div className="pills">{s.domains.map((d) => <span className="pill" key={d}>{d}<button type="button" aria-label={'Remove ' + d} onClick={() => set('sandbox', { ...s, domains: s.domains.filter((x) => x !== d) })}><Icon name="x" size={12} /></button></span>)}
          {!s.domains.includes('api.paylane.test') && <button type="button" className="pill" onClick={() => add('api.paylane.test')}><Icon name="plus" size={13} />api.paylane.test</button>}</div>
        <Field label="Host" hideLabel mono placeholder="*.example.com" value={host} onChange={setHost} onEnter={() => add(host)} action={<button type="button" className="btn" disabled={!host.trim()} onClick={() => add(host)}>Add host</button>} />
      </Group>
    </>
  )
}

function HooksPanel({ suggest }: PanelProps) {
  const { rig, set } = useRig()
  return (
    <Group title="In the order they fire">
      <div className="timeline">
        {HOOKS.map((h) => <Switch key={h.id} label={h.label} line={<>{h.line}<code>{h.event}</code></>} checked={rig.hooks.includes(h.id)} onChange={(on) => { set('hooks', (x) => HOOKS.map((y) => y.id).filter((y) => (y === h.id ? on : x.includes(y)))); if (on) suggest(h.task) }} />)}
      </div>
    </Group>
  )
}

/* ---------- reach ---------- */

function Skills() {
  const { rig, set } = useRig()
  return (
    <>
      <Group title="Installed">{SKILLS.map((s) => <Switch key={s.id} label={'/' + s.label} line={s.line} checked={rig.skills.on.includes(s.id)} onChange={(on) => set('skills', (x) => ({ ...x, on: flip(x.on, s.id, on) }))} />)}</Group>
      <Group title="Who can start them">
        <Choices label="Who can start skills" value={rig.skills.call} onChange={(call) => set('skills', (x) => ({ ...x, call }))} options={[{ value: 'both', label: 'You or Claude', hint: 'Claude loads one when the description fits' }, { value: 'manual', label: 'Only you', hint: 'Sets disable-model-invocation. Type /ship-check to run it' }]} />
      </Group>
    </>
  )
}
function Agents() {
  const { rig, set } = useRig()
  return (
    <>
      <Group title="Team">{AGENTS.map((a) => <Switch key={a.id} label={<><i className="dot" style={{ background: a.color }} />{a.id}</>} line={a.line} checked={rig.agents.on.includes(a.id)} onChange={(on) => set('agents', (x) => ({ ...x, on: flip(x.on, a.id, on) }))} />)}</Group>
      <Group title="Working conditions">
        <Segmented<AgentModel> label="Model" value={rig.agents.model} onChange={(model) => set('agents', (x) => ({ ...x, model }))} options={[{ value: 'inherit', label: 'Same as you' }, { value: 'sonnet', label: 'Sonnet' }, { value: 'haiku', label: 'Haiku' }]} />
        <Switch label="Private copy of the repo" line="Each agent works in its own git worktree" checked={rig.agents.worktree} onChange={(worktree) => set('agents', (x) => ({ ...x, worktree }))} />
      </Group>
    </>
  )
}
function Mcp({ suggest }: PanelProps) {
  const { rig, set } = useRig()
  return <Group title="Servers">{MCP.map((m) => <Switch key={m.id} label={m.label} line={m.line} checked={rig.mcp.includes(m.id)} onChange={(on) => { set('mcp', (x) => flip(x, m.id, on)); if (on) suggest(m.task) }} />)}</Group>
}

/* ---------- deep end ---------- */

function Model() {
  const { rig, set } = useRig()
  return (
    <>
      <Group title="Model"><Choices label="Model" value={rig.model.id} onChange={(id) => set('model', (m) => ({ ...m, id }))} options={MODELS.map((m) => ({ value: m.id, label: m.label, hint: m.line }))} /></Group>
      <Group title="Effort">
        <Segmented label="Effort" hideLabel value={rig.model.effort} onChange={(effort) => set('model', (m) => ({ ...m, effort }))} options={EFFORTS.map((e) => ({ value: e, label: e }))} />
        {rig.model.effort === 'max' && <p className="hint">Max lasts for one session and is not saved in settings. Start it with /effort max.</p>}
      </Group>
    </>
  )
}

function Keys() {
  const { rig, set } = useRig()
  const [listening, setListening] = useState<KeyAction | null>(null)
  const [msg, setMsg] = useState<{ id: KeyAction; text: string; bad: boolean } | null>(null)
  const current = (a: (typeof KEY_ACTIONS)[number]) => (rig.keys[a.id] === undefined ? a.preset : rig.keys[a.id]!)
  const capture = (a: (typeof KEY_ACTIONS)[number]) => (e: KeyboardEvent) => {
    if (listening !== a.id) return
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) return
    e.preventDefault(); e.stopPropagation()
    if (e.key === 'Escape') { setListening(null); return }
    const combo = comboOf(e.nativeEvent)
    if (!combo) return
    const clash = KEY_ACTIONS.find((x) => x.id !== a.id && current(x) === combo)
    const no = whyNot(combo) ?? (clash ? `${prettyKey(combo)} already does "${clash.label}". Change that one first.` : null)
    if (no) { setMsg({ id: a.id, text: no, bad: true }); return }
    set('keys', (k) => { const next = { ...k }; if (combo === a.preset) delete next[a.id]; else next[a.id] = combo; return next })
    const warn = careful(combo)
    setMsg(warn ? { id: a.id, text: warn, bad: false } : null)
    setListening(null)
  }
  return (
    <Group title="In the prompt">
      {KEY_ACTIONS.map((a) => {
        const key = current(a)
        return (
          <div className="keyrow" key={a.id}>
            <span className="row-text"><span className="row-label">{a.label}</span><code className="row-line">{a.id}</code></span>
            <button type="button" className="keycap" data-live={listening === a.id || undefined} aria-label={`${a.label}: ${key ? prettyKey(key) : 'no key'}. Press to record a new shortcut`}
              onClick={() => { setListening(a.id); setMsg(null) }} onKeyDown={capture(a)} onBlur={() => setListening((l) => (l === a.id ? null : l))}>
              {listening === a.id ? 'Press keys' : key ? prettyKey(key) : 'No key'}
            </button>
            {rig.keys[a.id] !== undefined
              ? <button type="button" className="icon-btn" aria-label={'Restore ' + a.label} onClick={() => set('keys', (k) => { const n = { ...k }; delete n[a.id]; return n })}><Icon name="again" size={14} /></button>
              : <button type="button" className="icon-btn" aria-label={'Unbind ' + a.label} disabled={!key} onClick={() => set('keys', (k) => ({ ...k, [a.id]: null }))}><Icon name="x" size={14} /></button>}
            {msg?.id === a.id && <p className={msg.bad ? 'hint bad' : 'hint'} role="status">{msg.text}</p>}
          </div>
        )
      })}
      <p className="hint">Your browser keeps a few shortcuts for itself, such as Ctrl + W and Ctrl + T, so they cannot be recorded here.</p>
    </Group>
  )
}

function Mods() {
  const { rig, set } = useRig()
  const m = rig.mods
  return (
    <>
      <Group title="Tally mod"><Switch label="Count tool calls" line="Draws beside the spinner and adds a command" checked={m.tally} onChange={(tally) => set('mods', { ...m, tally })} /></Group>
      <Group title="Make it yours">
        <div className="pair">
          <Field label="Spinner label" value={m.label} max={24} onChange={(label) => set('mods', { ...m, label, tally: true })} />
          <Field label="Command name" mono value={m.command} max={24} onChange={(command) => set('mods', { ...m, command: command.toLowerCase().replace(/[^a-z0-9-]/g, ''), tally: true })} />
        </div>
      </Group>
    </>
  )
}

export const PANELS: Record<PartId, (p: PanelProps) => ReactNode> = {
  theme: Theme, statusline: StatusLinePanel, spinner: SpinnerPanel, style: StylePanel, memory: MemoryPanel, credit: Credit,
  mode: ModePanel, rules: Rules, sandbox: Sandbox, hooks: HooksPanel, skills: Skills, agents: Agents, mcp: Mcp, model: Model, keys: Keys, mods: Mods,
}
