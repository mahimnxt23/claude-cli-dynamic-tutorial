import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { BASES, CHECKED_VERSION, KEY_ACTIONS, MODELS, MODES, SEPARATORS, SKILLS, STYLES, THEME_PRESETS, isLight, spinnerWords } from '../rig/catalog'
import { modCommand } from '../rig/files'
import { segments } from '../rig/statusline'
import type { KeyAction, Rig, StyleId } from '../rig/types'
import type { Ask, DiffLine, SimEvent, Stats } from '../sim/events'
import type { Item, SessionView } from '../sim/useSession'
import { useRig } from '../state/rig'
import { comboOf, prettyKey } from './keys'

export function termVars(rig: Rig): CSSProperties {
  const t = { ...BASES[rig.theme.base], ...rig.theme.overrides }
  const light = isLight(rig.theme.base)
  return {
    '--t-bg': light ? '#fbfaf6' : '#181715', '--t-claude': t.claude, '--t-text': t.text, '--t-dim': t.inactive, '--t-subtle': t.subtle, '--t-permission': t.permission,
    '--t-ok': t.success, '--t-error': t.error, '--t-warn': t.warning, '--t-border': t.promptBorder, '--t-plan': t.planMode, '--t-accept': t.autoAccept,
    '--t-add': t.diffAdded, '--t-del': t.diffRemoved, '--t-user': t.userMessageBackground,
    '--a-cyan': light ? '#0b6e84' : '#6fc7d9', '--a-green': light ? '#2c7a39' : '#7fcf8a', '--a-yellow': light ? '#8a6116' : '#e5c07b', '--a-red': light ? '#ab2b3f' : '#ff7b88',
    '--a-magenta': light ? '#8b2f8f' : '#d7a0e8', '--a-blue': light ? '#1f5fae' : '#82aaff', '--a-dim': t.inactive,
    colorScheme: light ? 'light' : 'dark',
  } as CSSProperties
}

export function StatusLine({ rig, stats }: { rig: Rig; stats: Stats }) {
  if (!rig.statusline.on || !rig.statusline.segments.length) return null
  const list = segments(rig, { dir: 'paper-lantern', branch: 'fix/expiry', context: stats.context, cost: stats.cost, seconds: stats.seconds, added: stats.added, removed: stats.removed, limit: 23 + stats.cost * 6 })
  return (
    <div className="t-status">
      {list.map((s, i) => (
        <Fragment key={s.id}>
          {i > 0 && <span className="t-sep">{SEPARATORS[rig.statusline.separator].text}</span>}
          <span className="t-seg" style={rig.statusline.color ? { color: `var(--a-${s.ink})` } : undefined}>{s.text}</span>
        </Fragment>
      ))}
    </div>
  )
}

const MODE_INK: Record<Stats['mode'], string> = { default: 'var(--t-dim)', acceptEdits: 'var(--t-accept)', plan: 'var(--t-plan)', auto: 'var(--t-warn)', dontAsk: 'var(--t-error)', bypassPermissions: 'var(--t-error)' }
export function Footer({ rig, mode }: { rig: Rig; mode: Stats['mode'] }) {
  const m = MODES.find((x) => x.id === mode)!
  const key = rig.keys['chat:cycleMode'] === undefined ? 'shift+tab' : rig.keys['chat:cycleMode']
  const bars = mode === 'default' || mode === 'plan'
  return (
    <div className="t-footer">
      <span key={mode} className="t-mode" style={{ color: MODE_INK[mode] }}>
        <svg width="11" height="10" viewBox="0 0 11 10" fill="currentColor" aria-hidden="true">{bars ? <path d="M2 1h2.2v8H2zM6.4 1h2.2v8H6.4z" /> : <path d="M0 1l5 4-5 4zM5.5 1l5 4-5 4z" />}</svg>
        {m.footer}
      </span>
      {key && <span className="t-dim"> ({key} to cycle)</span>}
    </div>
  )
}

export const Caret = () => <svg className="t-chevron" width="8" height="11" viewBox="0 0 8 11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.2l4.6 4.3-4.6 4.3" /></svg>

function Words({ text }: { text: string }) {
  let n = 0
  return text.split('\n').map((line, i) => (
    <span className="t-line" key={i}>
      {line.split(/(`[^`]+`)/).flatMap((part, j) => part.startsWith('`')
        ? [<code key={j} className="w" style={{ '--n': n++ } as CSSProperties}>{part.slice(1, -1)}</code>]
        : part.split(/(?<=\s)/).map((w, k) => <span key={j + '.' + k} className="w" style={{ '--n': n++ } as CSSProperties}>{w}</span>))}
    </span>
  ))
}

function Diff({ lines, patched }: { lines: DiffLine[]; patched?: boolean }) {
  return (
    <div className="t-diff" data-patched={patched || undefined}>
      {lines.map(([op, no, text], i) => (
        <div key={i + text} data-op={op} style={{ '--n': i } as CSSProperties}><span className="t-no">{no}</span><span className="t-op">{op}</span><span>{text || ' '}</span></div>
      ))}
    </div>
  )
}

function Row({ dot, children }: { dot?: 'ok' | 'error' | 'wait' | 'text'; children: ReactNode }) {
  return <div className="t-row"><span className="t-dot" data-tone={dot} aria-hidden="true" /><div>{children}</div></div>
}

function Agents({ ev, pending }: { ev: Extract<SimEvent, { k: 'agents' }>; pending?: boolean }) {
  return (
    <Row dot={pending ? 'wait' : 'ok'}>
      <b>{pending ? `Running ${ev.rows.length} ${ev.rows.length === 1 ? 'agent' : 'agents'}` : `${ev.rows.length} ${ev.rows.length === 1 ? 'agent' : 'agents'} finished`}</b>
      {ev.rows.map((r) => (
        <div className="t-agent" key={r.id} style={{ '--c': r.color, '--d': r.ms + 'ms' } as CSSProperties} data-live={pending || undefined}>
          <span className="t-agent-name">{r.id}</span><span>{r.task}</span><span className="t-dim">{r.tools} tools, {r.tokens} tokens</span>
          <span className="t-agent-bar" aria-hidden="true"><i /></span>
          {!pending && <span className="t-agent-found">{r.found}</span>}
        </div>
      ))}
    </Row>
  )
}

function Entry({ item, rig }: { item: Item; rig: Rig }) {
  const { ev } = item
  switch (ev.k) {
    case 'user': return <div className="t-user"><Caret />{ev.text}</div>
    case 'say': return <Row dot="text"><Words text={ev.text} /></Row>
    case 'local': return <div className="t-local"><Words text={ev.text} /></div>
    case 'insight': return <div className="t-insight"><b>Insight</b>{ev.points.map((p) => <p key={p}><Words text={p} /></p>)}</div>
    case 'tool': return (
      <Row dot={item.pending ? 'wait' : ev.tone === 'error' ? 'error' : 'ok'}>
        <b>{ev.name}</b>{ev.arg && <span>({ev.arg})</span>}
        <div className="t-out" data-tone={item.pending ? 'dim' : ev.tone}>{item.pending ? <span>Running…</span> : ev.out.map((l, i) => <span key={i}>{l || ' '}</span>)}</div>
      </Row>
    )
    case 'diff': return <Row dot="ok"><b>{ev.verb}</b>({ev.file})<Diff lines={ev.lines} patched={item.answer === 'patched'} /></Row>
    case 'agents': return <Agents ev={ev} pending={item.pending} />
    case 'ask': return <Row dot="ok"><b>{ev.ask.title}</b><div className="t-out"><span>{ev.ask.options.find((o) => o.id === item.answer)?.label}</span></div></Row>
    case 'think': return rig.model.effort === 'max' || rig.model.effort === 'xhigh' ? <div className="t-local">Thought it through ({ev.tokens} tokens)</div> : null
    default: return null
  }
}

function AskPanel({ ask, onAnswer }: { ask: Ask; onAnswer: (id: string) => void }) {
  const [at, setAt] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { setAt(0) }, [ask])
  // Take focus only when the visitor is already working in this terminal.
  useEffect(() => { const el = box.current; if (el?.closest('.term')?.contains(document.activeElement)) el.focus({ preventScroll: true }) }, [ask])
  const onKey = (e: KeyboardEvent) => {
    const n = Number(e.key)
    if (e.key === 'ArrowDown') setAt((a) => (a + 1) % ask.options.length)
    else if (e.key === 'ArrowUp') setAt((a) => (a - 1 + ask.options.length) % ask.options.length)
    else if (e.key === 'Enter' && e.target === box.current) onAnswer(ask.options[at]!.id)
    else if (n >= 1 && n <= ask.options.length) onAnswer(ask.options[n - 1]!.id)
    else return
    e.preventDefault(); e.stopPropagation()
  }
  return (
    <div className="t-ask" data-kind={ask.kind} ref={box} tabIndex={0} role="group" aria-label={ask.title + '. ' + ask.question} onKeyDown={onKey}>
      <b className="t-ask-title">{ask.title}</b>
      {ask.body.length > 0 && <div className="t-ask-body">{ask.body.map((b) => <span key={b}>{b}</span>)}{ask.note && <span className="t-dim">{ask.note}</span>}</div>}
      <p>{ask.question}</p>
      {ask.options.map((o, i) => (
        <button type="button" key={o.id} data-on={i === at || undefined} onPointerMove={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => onAnswer(o.id)}>
          <span className="t-caret"><Caret /></span>{i + 1}. {o.label}{o.key && <span className="t-dim"> ({o.key})</span>}
        </button>
      ))}
    </div>
  )
}

const TIPS = ['Your mode shortcut works here. Click the prompt and try it', 'Type / to see what this terminal understands', 'You can answer a prompt with the number keys']

export function Spinner({ rig, tools, tokens }: { rig: Rig; tools: number; tokens: number }) {
  const words = useMemo(() => spinnerWords(rig), [rig.spinner])
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((n) => n + 1), 1700); return () => clearInterval(t) }, [])
  const mod = rig.mods.tally ? ` ${rig.mods.label || 'tool calls'}: ${tools}…` : '…'
  return (
    <div className="t-spin" data-still={rig.spinner.reduceMotion || undefined}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M7 1.5v11M2.2 4.2l9.6 5.6M11.8 4.2L2.2 9.8" /></g></svg>
      <span key={i} className="t-verb">{words[i % words.length]}{mod}</span>
      <span className="t-dim"> ({tokens} tokens)</span>
      {rig.spinner.tips && <div className="t-tip">Tip: {TIPS[Math.floor(i / 3) % TIPS.length]}</div>}
    </div>
  )
}

export function Banner({ rig }: { rig: Rig }) {
  return (
    <div className="t-banner">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5.6 18.4a9 9 0 1 1 12.8 0M12 12l4.2-4.2" /></svg>
      <div><b>Claude Code</b> <span className="t-dim">v{CHECKED_VERSION}, simulated</span><br />
        <span className="t-dim">{MODELS.find((m) => m.id === rig.model.id)!.display} with {rig.model.effort} effort</span><br /><span className="t-dim">~/code/paper-lantern</span></div>
    </div>
  )
}

/** The simulated session, themed and wired to the visitor's setup. */
export function Terminal({ session, compact }: { session: SessionView; compact?: boolean }) {
  const { rig, set } = useRig()
  const { items, status, ask, draft, setDraft, stats } = session
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const [stash, setStash] = useState('')
  const [menuAt, setMenuAt] = useState(0)
  const [flash, setFlash] = useState('')
  const flashTimer = useRef(0)
  const open = status === 'idle' || status === 'done'
  const mode = open ? rig.mode : stats.mode

  useLayoutEffect(() => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight })
  useEffect(() => { if (status === 'typing') stick.current = true }, [status])
  const say = (text: string) => { clearTimeout(flashTimer.current); setFlash(text); flashTimer.current = window.setTimeout(() => setFlash(''), 2600) }

  const commands = useMemo(() => [
    ...THEME_PRESETS.map((t) => ({ name: '/theme ' + t.name.toLowerCase(), line: 'Switch the color theme', run: () => { set('theme', t); session.note('Theme set to ' + t.name) } })),
    ...STYLES.map((s) => ({ name: '/output-style ' + s.id.toLowerCase(), line: s.line, run: () => { set('style', s.id as StyleId); session.note('Output style set to ' + s.id) } })),
    ...MODELS.map((m) => ({ name: '/model ' + m.id, line: m.line, run: () => { set('model', (v) => ({ ...v, id: m.id })); session.note('Model set to ' + m.label) } })),
    ...SKILLS.filter((s) => s.id === 'ship-check' && rig.skills.on.includes(s.id)).map((s) => ({ name: '/' + s.id, line: s.line, run: () => void session.play('ship', '/' + s.id) })),
    ...(rig.mods.tally ? [{ name: '/' + modCommand(rig), line: 'From your mod', run: () => session.note(`tally-mod: ${stats.tools} tool calls since this mod loaded`) }] : []),
    { name: '/clear', line: 'Start with an empty conversation', run: () => session.clear() },
    { name: '/help', line: 'What this terminal can do', run: () => session.note('This is a simulation with scripted outcomes. Type / to see every command it knows, or press Run to play a session.') },
  ], [rig, session, set, stats.tools])
  const found = open && draft.startsWith('/') ? commands.filter((c) => c.name.startsWith(draft.toLowerCase())) : []

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    stick.current = true
    const cmd = found[menuAt] ?? commands.find((c) => c.name === text.toLowerCase())
    if (cmd) cmd.run()
    else session.note(text.startsWith('/') ? `Unknown here: ${text}. Type / to see what works.` : 'Outcomes here are scripted, so free text has no answer. Pick a task above and press Run, or type / for commands.')
  }
  const act = (a: KeyAction, combo: string) => {
    if (a === 'chat:cycleMode') {
      const cycle = MODES.filter((m) => ['default', 'acceptEdits', 'plan', 'auto'].includes(m.id))
      const next = cycle[(cycle.findIndex((m) => m.id === rig.mode) + 1) % cycle.length]!
      set('mode', next.id); say(next.footer)
    } else if (a === 'chat:modelPicker') {
      const next = MODELS[(MODELS.findIndex((m) => m.id === rig.model.id) + 1) % MODELS.length]!
      set('model', (v) => ({ ...v, id: next.id })); say('Model: ' + next.label)
    } else if (a === 'chat:stash') {
      if (draft) { setStash(draft); setDraft(''); say('Prompt stashed. Press it again to bring it back') } else if (stash) { setDraft(stash); setStash(''); say('Prompt restored') } else say('Nothing to stash yet. Type something first')
    } else if (a === 'chat:externalEditor') say(prettyKey(combo) + ': your editor would open with this prompt')
    else if (a === 'chat:thinkingToggle') say(prettyKey(combo) + ': thinking toggled')
    else if (rig.skills.on.includes('ship-check')) void session.play('ship', '/ship-check')
    else say('Turn on the ship-check skill first')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { if (draft) setDraft(''); else e.currentTarget.blur(); return }
    if (found.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setMenuAt((m) => (m + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length); return }
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); setDraft(found[menuAt]!.name); return }
    }
    if (e.key === 'Enter') { e.preventDefault(); submit(); return }
    const combo = comboOf(e.nativeEvent)
    const hit = combo && KEY_ACTIONS.find((a) => (rig.keys[a.id] === undefined ? a.preset : rig.keys[a.id]) === combo)
    if (hit) { e.preventDefault(); act(hit.id, combo) }
  }

  const tokens = items.reduce((n, x) => n + (x.ev.k === 'think' ? x.ev.tokens : 40), 0)
  return (
    <div className="term" data-compact={compact || undefined} style={termVars(rig)}>
      <div className="t-scroll" ref={scroller} tabIndex={0} role="log" aria-label="Simulated session"
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40 }}>
        <Banner rig={rig} />
        {items.map((x) => <Entry key={x.id} item={x} rig={rig} />)}
        {status === 'busy' && <Spinner rig={rig} tools={stats.tools} tokens={tokens} />}
        {status === 'done' && <div className="t-local">Worked for {Math.floor(stats.seconds / 60) ? Math.floor(stats.seconds / 60) + 'm ' : ''}{Math.round(stats.seconds % 60)}s</div>}
      </div>
      <div className="t-bottom">
        {ask ? <AskPanel ask={ask} onAnswer={session.answer} /> : (
          <>
            {found.length > 0 && (
              <ul className="t-menu" role="listbox" aria-label="Commands">
                {found.slice(Math.max(0, menuAt - 5), Math.max(6, menuAt + 1)).map((c) => (
                  <li key={c.name} role="option" aria-selected={c === found[menuAt]} onPointerDown={(e) => { e.preventDefault(); setDraft(''); c.run() }}><span>{c.name}</span><span className="t-dim">{c.line}</span></li>
                ))}
              </ul>
            )}
            <label className="t-prompt"><Caret />
              <span className="sr">Prompt. Press Escape to leave the terminal.</span>
              <input value={draft} readOnly={!open} placeholder={open ? 'Type / for commands' : ''} autoComplete="off" spellCheck={false} maxLength={200}
                onChange={(e) => { setDraft(e.target.value); setMenuAt(0) }} onKeyDown={open ? onKey : undefined} />
            </label>
            <StatusLine rig={rig} stats={stats} />
          </>
        )}
        <div className="t-foot"><Footer rig={rig} mode={mode} />{flash && <span className="t-flash" key={flash}>{flash}</span>}</div>
      </div>
    </div>
  )
}
