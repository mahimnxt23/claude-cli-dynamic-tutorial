import { useState } from 'react'
import { Journey } from '../journey/Journey'
import { MODES, SPINNER_SETS } from '../rig/catalog'
import { decide, type Call } from '../rig/decide'
import { BUILDS, STOCK } from '../rig/presets'
import type { PartId, Rig, TaskId } from '../rig/types'
import { go } from '../state/route'
import { useRig } from '../state/rig'
import { Banner, Caret, Footer, StatusLine, termVars } from '../term/Terminal'
import { Switch } from '../ui/controls'
import { useToast } from '../ui/Toast'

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

export function Home({ target }: { target: string | null }) {
  return <main id="main" tabIndex={-1}><Journey target={target} /><div className="after"><Leash /><Builds /></div></main>
}
