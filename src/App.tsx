import { useEffect, useState } from 'react'
import { Bench } from './bench/Bench'
import { Home } from './home/Home'
import { CHECKED_VERSION, DOCS } from './rig/catalog'
import { RigProvider } from './state/rig'
import { useRoute } from './state/route'
import { Icon, Mark } from './ui/Icon'
import { ToastProvider } from './ui/Toast'

const REPO = 'https://github.com/mahimnxt23/claude-cli-dynamic-tutorial'

function Nav({ path }: { path: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [path])
  const onBench = path.startsWith('/bench')
  return (
    <header className="nav" data-open={open || undefined}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <a className="brand" href="#/"><Mark />Tinkerbench</a>
      <button type="button" className="icon-btn nav-toggle" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}><Icon name={open ? 'x' : 'menu'} size={20} /></button>
      <nav aria-label="Site">
        <a href="#/" aria-current={!onBench ? 'page' : undefined}>Overview</a>
        <a href="#/bench/theme" aria-current={onBench ? 'page' : undefined}>Bench</a>
        <a href={REPO} target="_blank" rel="noreferrer">Source<Icon name="ext" size={13} /></a>
      </nav>
    </header>
  )
}

function Foot() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div><span className="brand"><Mark />Tinkerbench</span><p>An independent fan project. Not made, endorsed or reviewed by Anthropic. Claude and Claude Code are trademarks of Anthropic.</p></div>
        <div><h2>On this site</h2><a href="#/bench/theme">Bench</a><a href="#/bench/rules">Rule tester</a><a href="#/bench/keys">Key recorder</a></div>
        <div><h2>Elsewhere</h2><a href={DOCS + 'overview'} target="_blank" rel="noreferrer">Claude Code docs</a><a href={REPO} target="_blank" rel="noreferrer">Source on GitHub</a></div>
        <p className="foot-note">Sessions are scripted, with made-up times and costs. Settings were checked against the docs for version {CHECKED_VERSION}.</p>
      </div>
    </footer>
  )
}

function Shell() {
  const path = useRoute()
  const [, page, part] = path.split('/')
  return (
    <>
      <Nav path={path} />
      {page === 'bench' ? <Bench partId={part ?? 'theme'} /> : <><Home /><Foot /></>}
    </>
  )
}

export function App() {
  return <RigProvider><ToastProvider><Shell /></ToastProvider></RigProvider>
}
