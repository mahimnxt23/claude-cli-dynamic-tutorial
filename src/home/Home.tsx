import { useEffect, useMemo, useRef, useState } from 'react'
import { MODES, PARTS, SPINNER_SETS, STYLES, THEME_PRESETS } from '../rig/catalog'
import { decide, type Call } from '../rig/decide'
import { looseFiles } from '../rig/files'
import { BUILDS, STOCK } from '../rig/presets'
import type { PartId, Rig, SpinnerSet, TaskId } from '../rig/types'
import { useSession, type Speed } from '../sim/useSession'
import { calm, go } from '../state/route'
import { useRig } from '../state/rig'
import { Banner, Caret, Footer, StatusLine, Terminal, termVars } from '../term/Terminal'
import { Switch } from '../ui/controls'
import { useToast } from '../ui/Toast'
import { Code } from '../bench/Code'

const next = <T,>(xs: readonly T[], now: T) => xs[(xs.indexOf(now) + 1) % xs.length]!
const DIAL_STYLES = ['Default', 'Concise', 'Explanatory', 'Flight recorder', 'Rubber duck'] as const
const DIAL_SPIN: SpinnerSet[] = ['stock', 'noir', 'kitchen', 'heist', 'garden']

function Hero() {
  const { rig, set } = useRig()
  const [speed] = useState<Speed>(() => (calm() ? 0 : 1))
  const session = useSession(rig, speed)
  const { play } = session
  const first = useRef(true)
  // Theme, status line and spinner show at once. Voice and leash need a fresh run.
  useEffect(() => {
    const t = setTimeout(() => void play('fix'), first.current ? 700 : 450)
    first.current = false
    return () => clearTimeout(t)
  }, [rig.style, rig.mode, play])

  const dials: { label: string; value: string; turn: () => void }[] = [
    { label: 'Theme', value: rig.theme.name, turn: () => set('theme', (t) => THEME_PRESETS[(THEME_PRESETS.findIndex((p) => p.name === t.name) + 1) % THEME_PRESETS.length]!) },
    { label: 'Voice', value: STYLES.find((s) => s.id === rig.style)!.id, turn: () => set('style', (s) => next(DIAL_STYLES, s as (typeof DIAL_STYLES)[number])) },
    { label: 'Leash', value: MODES.find((m) => m.id === rig.mode)!.label, turn: () => set('mode', (m) => next(['default', 'acceptEdits', 'plan', 'auto'] as const, m as 'default')) },
    { label: 'Spinner', value: SPINNER_SETS[rig.spinner.set].label, turn: () => set('spinner', (s) => ({ ...s, set: next(DIAL_SPIN, s.set) })) },
    { label: 'Status line', value: rig.statusline.on ? 'On' : 'Off', turn: () => set('statusline', (s) => ({ ...s, on: !s.on, segments: s.segments.length ? s.segments : ['model', 'context'] })) },
  ]
  return (
    <section className="hero">
      <div className="hero-text">
        <h1><span>Change a setting.</span> <span>Watch what it does.</span></h1>
        <p>A workbench for people who cannot leave the defaults alone. Turn any part of Claude Code, see a simulated session react, then take the real config files home.</p>
        <div className="actions">
          <a className="btn primary big" href="#/bench/theme">Open the bench</a>
          <a className="btn big" href="#builds" onClick={(e) => { e.preventDefault(); document.getElementById('builds')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }) }}>See finished builds</a>
        </div>
      </div>
      <div className="hero-stage">
        <div className="dials" role="group" aria-label="Turn a setting">
          {dials.map((d) => (
            <button type="button" key={d.label} onClick={d.turn}><span>{d.label}</span><b key={d.value}>{d.value}</b></button>
          ))}
        </div>
        <Terminal session={session} compact />
        <div className="hero-note">
          <span>Click the dials, or answer the prompts yourself.</span>
          {session.status === 'done'
            ? <button type="button" className="link" onClick={() => void play('fix')}>Run it again</button>
            : <button type="button" className="link" disabled={session.status === 'asking'} onClick={() => session.setPaused(!session.paused)}>{session.paused ? 'Resume' : 'Pause'}</button>}
        </div>
      </div>
    </section>
  )
}

const CALLS: { label: string; call: Call }[] = [
  { label: 'Read src/cart.ts', call: { tool: 'Read', arg: 'src/cart.ts' } },
  { label: 'Edit src/cart.ts', call: { tool: 'Edit', arg: 'src/cart.ts', writes: true } },
  { label: 'pnpm test', call: { tool: 'Bash', arg: 'pnpm test' } },
  { label: 'rm -rf dist', call: { tool: 'Bash', arg: 'rm -rf dist', writes: true } },
  { label: 'git push', call: { tool: 'Bash', arg: 'git push', writes: true } },
  { label: 'git push --force', call: { tool: 'Bash', arg: 'git push --force', writes: true, risk: 'force push' } },
]
const WORD = { run: 'Runs', ask: 'Asks', deny: 'Refused', hold: 'Waits' } as const

function Leash() {
  const [allow, setAllow] = useState(false)
  const [ask, setAsk] = useState(false)
  const [deny, setDeny] = useState(false)
  const [guard, setGuard] = useState(false)
  const rig: Rig = { ...STOCK, hooks: guard ? ['guard'] : [], rules: { allow: allow ? ['Bash(pnpm test *)'] : [], ask: ask ? ['Bash(git push *)'] : [], deny: deny ? ['Bash(git push --force*)'] : [] } }
  return (
    <section className="band card-band">
      <div className="wrap leash">
        <div className="leash-side">
          <h2>Six modes, one set of rules</h2>
          <p>Add a rule and see which answers flip. Deny rules and hooks hold even in bypass mode, which surprises most people.</p>
          <Switch label="Allow the tests" line="Bash(pnpm test *)" checked={allow} onChange={setAllow} />
          <Switch label="Ask before any push" line="Bash(git push *)" checked={ask} onChange={setAsk} />
          <Switch label="Deny force pushes" line="Bash(git push --force*)" checked={deny} onChange={setDeny} />
          <Switch label="Add a guard hook" line="Blocks rm -rf and force pushes" checked={guard} onChange={setGuard} />
        </div>
        <div className="grid-scroll" tabIndex={0} role="region" aria-label="What each mode does with six actions">
          <table className="grid">
            <thead><tr><td />{MODES.map((m) => <th scope="col" key={m.id}>{m.label}</th>)}</tr></thead>
            <tbody>{CALLS.map((c) => (
              <tr key={c.label}><th scope="row"><code>{c.label}</code></th>
                {MODES.map((m) => { const v = decide(c.call, rig, m.id).verdict; return <td key={m.id}><span className="cell" data-v={v} key={v}>{WORD[v]}</span></td> })}</tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

function Builds() {
  const { rig, load } = useRig()
  const toast = useToast()
  const [id, setId] = useState(BUILDS[0]!.id)
  const b = BUILDS.find((x) => x.id === id)!
  const stats = { mode: b.rig.mode, context: 34, cost: 0.42, seconds: 192, tools: 9, asked: 0, blocked: 0, added: 12, removed: 3 }
  const word = b.rig.spinner.set === 'stock' ? 'Pondering' : SPINNER_SETS[b.rig.spinner.set].words[0]
  const take = () => { const before = rig; load(b.rig); go('/bench/' + (START[b.id] ?? 'theme')); toast(b.name + ' is on the bench.', { label: 'Undo', run: () => load(before) }) }
  return (
    <section className="band dark-band" id="builds">
      <div className="wrap builds">
        <div>
          <h2>Six finished builds</h2>
          <div className="build-list" role="group" aria-label="Builds">
            {BUILDS.map((x) => <button type="button" key={x.id} aria-pressed={x.id === id} onClick={() => setId(x.id)}><span>{x.name}</span><small>{x.line}</small></button>)}
          </div>
        </div>
        <div className="build-view" key={id}>
          <div className="term still" style={termVars(b.rig)} aria-hidden="true">
            <div className="t-scroll"><Banner rig={b.rig} /><div className="t-user"><Caret />{PROMPT[b.task]}</div>
              <div className="t-spin" data-still><svg width="14" height="14" viewBox="0 0 14 14"><g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M7 1.5v11M2.2 4.2l9.6 5.6M11.8 4.2L2.2 9.8" /></g></svg><span>{word}{b.rig.mods.tally ? ` ${b.rig.mods.label}: 9…` : '…'}</span></div></div>
            <div className="t-bottom"><div className="t-prompt"><Caret /></div><StatusLine rig={b.rig} stats={stats} /><div className="t-foot"><Footer rig={b.rig} mode={b.rig.mode} /></div></div>
          </div>
          <p>{b.why}</p>
          <button type="button" className="btn primary" onClick={take}>Put {b.name} on the bench</button>
        </div>
      </div>
    </section>
  )
}
const START: Record<string, PartId> = { 'night-shift': 'hooks', locksmith: 'sandbox', apprentice: 'style', 'review-board': 'agents', 'assembly-line': 'skills', 'mad-scientist': 'mods' }
const PROMPT: Record<TaskId, string> = { fix: 'The cart test fails near midnight. Fix it.', ship: 'Clean up, commit this and push.', review: 'Review this branch.', probe: 'Why does staging reject our payments?' }

function Index() {
  return (
    <section className="band">
      <div className="wrap">
        <h2>Sixteen parts to turn</h2>
        <p className="lead">They all feed the same session, so a hook you add in one place shows up in every task afterwards.</p>
        <div className="index">
          {[...new Set(PARTS.map((p) => p.group))].map((g) => (
            <div key={g}><h3>{g}</h3><ul>{PARTS.filter((p) => p.group === g).map((p) => <li key={p.id}><a href={'#/bench/' + p.id}><b>{p.name}</b><span>{p.line}</span></a></li>)}</ul></div>
          ))}
        </div>
      </div>
    </section>
  )
}

function TakeHome() {
  const files = useMemo(() => looseFiles(BUILDS.find((b) => b.id === 'assembly-line')!.rig), [])
  const [i, setI] = useState(0)
  const f = files[i]!
  return (
    <section className="wrap take">
      <div className="take-text">
        <h2>The session is fake. The files are real.</h2>
        <p>Everything you set is written as the file Claude Code reads: settings, themes, scripts, skills, agents. Copy one, download them all, or pack them as a plugin.</p>
        <a className="btn inverted" href="#/bench/hooks">Start with a hook</a>
      </div>
      <div className="take-files">
        <div className="take-tabs" role="group" aria-label="Example files">{files.slice(0, 6).map((x, n) => <button type="button" key={x.root + x.path} aria-pressed={n === i} onClick={() => setI(n)}>{x.root === 'home' ? '~/' + x.path : x.path}</button>)}</div>
        <Code text={f.text} lang={f.path.split('.').pop()!} key={i} />
      </div>
    </section>
  )
}

export function Home() {
  return <main id="main" tabIndex={-1}><Hero /><Leash /><Index /><Builds /><TakeHome /></main>
}
