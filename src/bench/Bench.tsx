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
import { useProgress } from '../state/progress'
import { MISSIONS } from './missions'
import { Mission } from './Mission'
import { Tour } from './Tour'
import { onTopOf, perch, say } from '../buddy/lint'
import { Dock } from './Dock'
import { PANELS } from './panels'

/** Parts that show at once, so the session can keep going. */
const LIVE: PartId[] = ['theme', 'statusline', 'keys']
const GROUPS = [...new Set(PARTS.map((p) => p.group))]

export function Bench({ partId }: { partId: string }) {
  const part = partById(partId) ?? PARTS[0]!
  const { rig, touched, load } = useRig()
  const toast = useToast()
  const { solved, toured, tour } = useProgress()
  const [touring, setTouring] = useState(!toured)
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
  useEffect(() => perch(onTopOf(touring ? '.tour-card' : status === 'asking' ? '.bench .t-ask' : '.bench .term', touring ? 0.8 : status === 'asking' ? 0.93 : 0.6)), [touring, status])
  useEffect(() => { if (status === 'asking') say('It is waiting for you.', 'calm', 3200) }, [status])
  const { blocked } = session.stats
  useEffect(() => { if (blocked) say('Nope. Your setup said no.', 'shock', 3200) }, [blocked])
  const wins = useRef(solved.length)
  useEffect(() => { if (solved.length > wins.current) say(solved.length === 16 ? 'All sixteen! I am so proud.' : `Solved! ${solved.length} of 16.`, 'cheer'); wins.current = solved.length }, [solved.length])
  const showMe = () => {
    const m = MISSIONS[part.id]
    setTask(m.task)
    swap(m.show(rig), 'Set up for you. Watch the terminal.')
    if (!auto) setAuto(true)
  }
  const at = PARTS.indexOf(part), before = PARTS[at - 1], after = PARTS[at + 1]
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
                  <span>{p.name}{solved.includes(p.id) && <><Icon name="check" size={12} /><span className="sr">, solved</span></>}</span><small>{summary(rig, p.id)}</small>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="rail-foot">
          <button type="button" className="btn" onClick={() => void share()}><Icon name="link" />Copy link</button>
          <button type="button" className="btn quiet" onClick={() => setTouring(true)}>How it works</button>
          <button type="button" className="btn quiet" onClick={() => swap(STOCK, 'Back to a stock setup.')}>Reset</button>
        </div>
      </aside>

      <section className="panel" ref={panel} aria-labelledby="part-name">
        <div className="panel-pick"><Select label="Part" value={part.id} options={PARTS.map((p) => ({ value: p.id, label: p.name, hint: summary(rig, p.id) }))} onChange={(id) => go('/bench/' + id)} /></div>
        <div className="panel-in" key={part.id}>
          <h1 id="part-name">{part.name}</h1>
          <p className="panel-intro">{part.intro}</p>
          <Mission part={part.id} session={session} onShow={showMe} />
          <Panel suggest={suggest} />
          <p className="catch"><b>Easy to miss</b>{part.catch}</p>
          <a className="docs" href={DOCS + part.docs} target="_blank" rel="noreferrer">Read the official page<Icon name="ext" size={14} /></a>
          <nav className="steps" aria-label="Next part">
            {before ? <a className="btn" href={'#/bench/' + before.id}>{before.name}</a> : <a className="btn" href="#/">The story</a>}
            <span>{at + 1} of {PARTS.length}</span>
            {after ? <a className="btn primary" href={'#/bench/' + after.id}>Next: {after.name}</a> : <a className="btn primary" href="#/night/dawn">See your machine</a>}
          </nav>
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
      {touring && <Tour onEnd={() => { setTouring(false); tour() }} />}
    </main>
  )
}
