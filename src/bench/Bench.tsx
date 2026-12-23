import { useCallback, useEffect, useRef, useState } from 'react'
import { DOCS, PARTS, TASKS, partById } from '../rig/catalog'
import { BUILDS, STOCK } from '../rig/presets'
import { isChanged, summary } from '../rig/summary'
import type { PartId, Rig, TaskId } from '../rig/types'
import { useSession, type Speed } from '../sim/useSession'
import { calm, go } from '../state/route'
import { shareUrl, useRig } from '../state/rig'
import { Terminal } from '../term/Terminal'
import { Segmented, Select } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/Toast'
import { Dock } from './Dock'
import { PANELS } from './panels'

/** Parts that show at once, so the session can keep going. */
const LIVE: PartId[] = ['theme', 'statusline', 'keys']
const GROUPS = [...new Set(PARTS.map((p) => p.group))]

export function Bench({ partId }: { partId: string }) {
  const part = partById(partId) ?? PARTS[0]!
  const { rig, touched, load } = useRig()
  const toast = useToast()
  const [speed, setSpeed] = useState<Speed>(() => (calm() ? 0 : 1))
  const [auto, setAuto] = useState(true)
  const [task, setTask] = useState<TaskId>(part.task)
  const session = useSession(rig, speed)
  const { play, status, paused } = session
  const seen = useRef(touched.n)
  const now = useRef(status)
  now.current = status
  const panel = useRef<HTMLElement>(null)

  // Opening a part plays the task that shows it best.
  useEffect(() => {
    setTask(part.task)
    void play(part.task)
    panel.current?.scrollTo(0, 0)
  }, [part.id, play])

  // A changed setting plays the session again, unless the change came from inside the terminal.
  useEffect(() => {
    if (touched.n === seen.current) return
    seen.current = touched.n
    // New spinner words show while the spinner turns. Otherwise it takes a fresh run to see them.
    if (touched.part === 'spinner' && now.current === 'busy') return
    if (!auto || document.activeElement?.closest('.term') || (touched.part !== 'all' && LIVE.includes(touched.part))) return
    const t = setTimeout(() => void play(task), 650)
    return () => clearTimeout(t)
  }, [touched, auto, play, task])

  const suggest = useCallback((t: TaskId) => setTask(t), [])
  const swap = (next: Rig, text: string) => { const before = rig; load(next); toast(text, { label: 'Undo', run: () => load(before) }) }
  const share = async () => {
    const url = shareUrl(rig, '/bench/' + part.id)
    try { await navigator.clipboard.writeText(url); toast('Link copied. It carries your whole setup.') } catch { toast('The browser blocked the clipboard.') }
  }
  const Panel = PANELS[part.id]
  const running = status !== 'idle' && status !== 'done'

  return (
    <main id="main" className="bench" tabIndex={-1}>
      <aside className="rail">
        <Select label="Load a build" value={null} placeholder="Choose a build" options={BUILDS.map((b) => ({ value: b.id, label: b.name, hint: b.line }))}
          onChange={(id) => { const b = BUILDS.find((x) => x.id === id)!; setTask(b.task); swap(b.rig, b.name + ' is on the bench.') }} />
        <nav aria-label="Parts" className="rail-list">
          {GROUPS.map((g) => (
            <div key={g}><h2>{g}</h2>
              {PARTS.filter((p) => p.group === g).map((p) => (
                <a key={p.id} href={'#/bench/' + p.id} aria-current={p.id === part.id ? 'page' : undefined} data-changed={isChanged(rig, p.id) || undefined}>
                  <span>{p.name}</span><small>{summary(rig, p.id)}</small>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="rail-foot">
          <button type="button" className="btn" onClick={() => void share()}><Icon name="link" />Copy link</button>
          <button type="button" className="btn quiet" onClick={() => swap(STOCK, 'Back to a stock setup.')}>Reset</button>
        </div>
      </aside>

      <section className="panel" ref={panel} aria-labelledby="part-name">
        <div className="panel-pick"><Select label="Part" value={part.id} options={PARTS.map((p) => ({ value: p.id, label: p.name, hint: summary(rig, p.id) }))} onChange={(id) => go('/bench/' + id)} /></div>
        <div className="panel-in" key={part.id}>
          <h1 id="part-name">{part.name}</h1>
          <p className="panel-intro">{part.intro}</p>
          <Panel suggest={suggest} />
          <p className="catch"><b>Easy to miss</b>{part.catch}</p>
          <a className="docs" href={DOCS + part.docs} target="_blank" rel="noreferrer">Read the official page<Icon name="ext" size={14} /></a>
        </div>
      </section>

      <section className="stage" aria-label="Simulation">
        <div className="stage-bar">
          <Select label="Task" hideLabel value={task} options={TASKS.map((t) => ({ value: t.id, label: t.label, hint: t.prompt }))} onChange={(t) => { setTask(t); void play(t) }} />
          <button type="button" className="btn primary" onClick={() => void play(task)}><Icon name={status === 'idle' ? 'play' : 'again'} />{status === 'idle' ? 'Run' : 'Run again'}</button>
          <button type="button" className="btn" disabled={!running || status === 'asking'} onClick={() => session.setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} />{paused ? 'Resume' : 'Pause'}</button>
          <span className="grow" />
          <Segmented label="Speed" hideLabel value={String(speed) as '1' | '2' | '0'} onChange={(v) => setSpeed(Number(v) as Speed)} options={[{ value: '1', label: 'Normal' }, { value: '2', label: 'Fast' }, { value: '0', label: 'Instant' }]} />
        </div>
        <Terminal session={session} />
        <Dock session={session} part={part.id} auto={auto} setAuto={setAuto} />
      </section>
    </main>
  )
}
