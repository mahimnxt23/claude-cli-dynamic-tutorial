import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { partById } from '../rig/catalog'
import { leftBehind, looseFiles, pluginFiles, type OutFile } from '../rig/files'
import type { PartId } from '../rig/types'
import type { SessionView } from '../sim/useSession'
import { useRig } from '../state/rig'
import { Segmented, Switch } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/Toast'
import { Code } from './Code'
import { zip } from './zip'

const ROOTS: Record<OutFile['root'], string> = { home: 'Your home folder', project: 'Your project', plugin: 'Plugin folder' }
const VERB = { did: 'Active', stopped: 'Stepped in', missed: 'Missing', warn: 'Careful' } as const

function TraceList({ session, part }: { session: SessionView; part: PartId }) {
  const { trace, stats, last, status } = session
  const box = useRef<HTMLOListElement>(null)
  useEffect(() => { box.current?.parentElement?.scrollTo({ top: box.current.scrollHeight }) }, [trace.length])
  const change = (now: number, before: number | undefined) => (status === 'done' && before !== undefined && before !== now ? `, was ${before}` : '')
  return (
    <>
      <dl className="score">
        <div><dt>Asked you</dt><dd>{stats.asked}<small>{change(stats.asked, last?.asked)}</small></dd></div>
        <div><dt>Refused</dt><dd>{stats.blocked}<small>{change(stats.blocked, last?.blocked)}</small></dd></div>
        <div><dt>Tool calls</dt><dd>{stats.tools}<small>{change(stats.tools, last?.tools)}</small></dd></div>
        <div><dt>Context</dt><dd>{Math.floor(stats.context)}%<small>{change(Math.floor(stats.context), last ? Math.floor(last.context) : undefined)}</small></dd></div>
      </dl>
      <div className="dock-scroll" tabIndex={0} role="region" aria-label="What your setup did">
        {trace.length === 0 && <p className="hint">{status === 'idle' || status === 'done' ? 'Run a session. ' : ''}When your setup changes what happens, the reason shows up here.</p>}
        <ol className="trace" ref={box}>
          {trace.map((t) => (
            <li key={t.id} data-tone={t.tone} data-mine={t.part === part || undefined}>
              <span className="trace-tone">{VERB[t.tone]}</span>
              <div><b>{t.title}</b><p>{t.detail}</p></div>
              {t.part === part ? <span className="trace-link">This part</span> : <a className="trace-link" href={'#/bench/' + t.part}>{partById(t.part)!.name}</a>}
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}

function Files({ part }: { part: PartId }) {
  const { rig } = useRig()
  const toast = useToast()
  const [pack, setPack] = useState<'loose' | 'plugin'>('loose')
  const files = useMemo(() => (pack === 'loose' ? looseFiles(rig) : pluginFiles(rig)), [rig, pack])
  const [pick, setPick] = useState<string | null>(null)
  const idOf = (f: OutFile) => f.root + '/' + f.path
  const mine = files.find((f) => f.parts.includes(part))
  const now = files.find((f) => idOf(f) === pick) ?? mine ?? files[0]
  useEffect(() => setPick(null), [part, pack])
  const left = pack === 'plugin' ? leftBehind(rig).map((p) => partById(p)!.name) : []

  const copy = async () => {
    try { await navigator.clipboard.writeText(now!.text); toast('Copied ' + now!.path) } catch { toast('The browser blocked the clipboard. Select the text instead.') }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([zip(files.map((f) => ({ path: (f.root === 'plugin' ? '' : f.root + '/') + f.path, text: f.text })))], { type: 'application/zip' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: pack === 'loose' ? 'my-setup.zip' : 'my-rig-plugin.zip' })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Downloaded ' + a.download)
  }
  return (
    <>
      <div className="files-bar">
        <Segmented label="Pack as" hideLabel value={pack} onChange={setPack} options={[{ value: 'loose', label: 'Loose files' }, { value: 'plugin', label: 'One plugin' }]} />
        <button type="button" className="btn primary" disabled={!files.length} onClick={download}><Icon name="down" />Download zip</button>
      </div>
      {left.length > 0 && <p className="hint">A plugin cannot carry these, so take them as loose files: {left.join(', ')}.</p>}
      {!now ? <p className="hint">{pack === 'loose' ? 'This is a stock setup, so there is nothing to write. Change something and its file appears here.' : 'Nothing in this setup fits in a plugin yet. Themes, custom styles, hooks, skills, subagents, MCP servers and mods do.'}</p> : (
        <div className="files">
          <div className="files-list">
            {(['home', 'project', 'plugin'] as const).map((root) => {
              const own = files.filter((f) => f.root === root)
              return own.length > 0 && (
                <div key={root}><h3>{ROOTS[root]}</h3>
                  {own.map((f) => <button type="button" key={idOf(f)} aria-pressed={f === now} data-mine={f.parts.includes(part) || undefined} onClick={() => setPick(idOf(f))}>{f.path}</button>)}</div>
              )
            })}
          </div>
          <div className="files-view">
            <div className="files-name"><code>{now.path}</code><button type="button" className="btn dark" onClick={() => void copy()}><Icon name="copy" size={14} />Copy</button></div>
            <Code text={now.text} lang={now.path.split('.').pop()!} />
          </div>
        </div>
      )}
    </>
  )
}

export function Dock({ session, part, auto, setAuto }: { session: SessionView; part: PartId; auto: boolean; setAuto: (v: boolean) => void }) {
  const { rig } = useRig()
  const [tab, setTab] = useState<'trace' | 'files'>(() => (location.hash.includes('files') ? 'files' : 'trace'))
  const n = useMemo(() => looseFiles(rig).length, [rig])
  return (
    <section className="dock" aria-label="Results">
      <div className="dock-bar">
        <div role="tablist" aria-label="Results" className="tabs" style={{ '--i': tab === 'trace' ? 0 : 1 } as CSSProperties}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const next = tab === 'trace' ? 'files' : 'trace'; setTab(next); e.currentTarget.querySelector<HTMLElement>(`#tab-${next}`)?.focus() } }}>
          <button type="button" role="tab" id="tab-trace" aria-controls="dock-panel" aria-selected={tab === 'trace'} tabIndex={tab === 'trace' ? 0 : -1} onClick={() => setTab('trace')}>What happened</button>
          <button type="button" role="tab" id="tab-files" aria-controls="dock-panel" aria-selected={tab === 'files'} tabIndex={tab === 'files' ? 0 : -1} onClick={() => setTab('files')}>Your files <span className="count" key={n}>{n}</span></button>
        </div>
        <Switch label="Replay when I change something" checked={auto} onChange={setAuto} />
      </div>
      <div className="dock-body" id="dock-panel" role="tabpanel" aria-labelledby={'tab-' + tab} key={tab}>{tab === 'trace' ? <TraceList session={session} part={part} /> : <Files part={part} />}</div>
    </section>
  )
}
