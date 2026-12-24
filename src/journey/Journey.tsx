import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { onTopOf, perch, say } from '../buddy/lint'
import { PARTS, partById } from '../rig/catalog'
import { STOCK } from '../rig/presets'
import type { PartId, Rig } from '../rig/types'
import { useProgress } from '../state/progress'
import { shareUrl, useRig } from '../state/rig'
import { calm, go } from '../state/route'
import { Caret, StatusLine, termVars } from '../term/Terminal'
import { Icon } from '../ui/Icon'
import { useMap } from '../ui/PartsMap'
import { useToast } from '../ui/Toast'
import { BEATS, CHAPTERS, STOPS, clockAt, minutes, type Line, type Stop } from './story'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)

const LINES: Record<string, string> = {
  start: 'Psst. Scroll. I know the way.', theme: 'Ooh, colors.', statusline: 'Bright little numbers.', spinner: 'It spins. I spin.', style: 'I prefer it quiet.', memory: 'Paper. I will not eat it.',
  credit: 'Nobody ever credits the moth.', mode: 'Longer leash, longer nap.', rules: 'Red means no. Even for me.', sandbox: 'Fences. I fly over those.', hooks: 'Careful, sharp.', skills: 'A tiny library.',
  agents: 'Three new friends.', mcp: 'Do not chew the cables. Noted.', model: 'So warm in here.', keys: 'I walked on it once. It compiled.', mods: 'Yes. Open it.', dawn: 'Morning. Bedtime for moths.',
}
const inEffect = (rig: Rig, s: Stop, id: string) => {
  const c = s.choices.find((x) => x.id === id)
  return !!c && JSON.stringify(c.value(rig[s.part], rig)) === JSON.stringify(rig[s.part])
}
const scrollToBeat = (id: string) => {
  const el = document.getElementById('beat-' + id)
  if (!el) return
  el.scrollIntoView({ block: innerWidth > 860 || id === 'start' ? 'center' : 'end', behavior: calm() ? 'auto' : 'smooth' })
  el.focus({ preventScroll: true })
}

function Screen({ lines }: { lines: Line[] }) {
  return <>{lines.map(([tone, text], i) => <div className="scene-line" data-tone={tone} key={i + text} style={{ '--n': i } as CSSProperties}>{tone === 'user' && <Caret />}{text}</div>)}</>
}

/** The machine the night is about: one screen, sixteen sockets. Sockets light up as parts are decided. */
function Stage({ beat, stage }: { beat: number; stage: React.RefObject<HTMLDivElement | null> }) {
  const { rig } = useRig()
  const { picks } = useProgress()
  const b = BEATS[beat]!, stop = STOPS.find((s) => s.part === b.part)
  const choice = stop?.choices.find((c) => c.id === picks[stop.part])
  const lines: Line[] = stop ? (choice?.screen ?? stop.before) : beat === 0
    ? [['user', 'The cart test fails near midnight. Find out why.'], ['text', 'I can look into that.'], ['dim', 'Where do you want to start?']]
    : b.id === 'dawn' ? [['ok', 'Bash(pnpm test)'], ['dim', 'PASS 31 tests in 9 files'], ['text', 'Every cart made it to morning.']]
      : [['claude', CHAPTERS.find((c) => c.id === b.chapter)!.group], ['dim', CHAPTERS.find((c) => c.id === b.chapter)!.stops.map((s) => partById(s.part)!.name).join(', ')]]
  return (
    <div className="scene" data-sky={b.sky} aria-hidden="true">
      <i className="sky evening" /><i className="sky night" /><i className="sky deep" /><i className="sky dawn" />
      <div className="stars" />
      <div className="scene-view">
        <div className="machine" ref={stage}>
          <div className="machine-screen" style={termVars(rig)}>
            <div className="machine-lines" key={b.id + (choice?.id ?? '')}><Screen lines={lines} /></div>
            <div className="t-prompt"><Caret /></div>
            <StatusLine rig={rig} stats={{ mode: rig.mode, context: 34, cost: 0.42, seconds: 192, tools: 9, asked: 0, blocked: 0, added: 12, removed: 3 }} />
          </div>
          <div className="sockets">{PARTS.map((p) => <i key={p.id} data-on={!!picks[p.id] || undefined} data-now={p.id === b.part || undefined} />)}</div>
        </div>
      </div>
    </div>
  )
}

function StopCard({ stop, next }: { stop: Stop; next: string }) {
  const { rig, set } = useRig()
  const { picks, pick } = useProgress()
  const chosen = stop.choices.find((c) => c.id === picks[stop.part])
  const part = partById(stop.part)!
  return (
    <section className="beat stop" id={'beat-' + stop.part} data-beat={stop.part} tabIndex={-1} aria-labelledby={'title-' + stop.part}>
      <article className="stop-card">
        <p className="stop-meta"><time>{stop.clock}</time><span>{part.name}</span></p>
        <h3 id={'title-' + stop.part}>{stop.title}</h3>
        <p>{stop.story}</p>
        <div className="stop-choices" role="group" aria-label={'Your choice for ' + part.name}>
          {stop.choices.map((c) => (
            <button type="button" key={c.id} aria-pressed={chosen?.id === c.id && inEffect(rig, stop, c.id)}
              onClick={() => { set(stop.part, (now: Rig[PartId]) => c.value(now, rig) as never); pick(stop.part, c.id); say(c.id === 'none' || c.id === 'off' ? 'Fair enough.' : 'Click. That one is yours now.', 'cheer', 2600) }}>{c.label}</button>
          ))}
        </div>
        <p className="stop-after" role="status">{chosen ? chosen.after : ''}</p>
        <div className="stop-foot">
          <a href={'#/bench/' + stop.part}>Take it apart on the bench</a>
          <button type="button" className={chosen ? 'btn primary' : 'btn'} onClick={() => scrollToBeat(next)}>{chosen ? 'Next' : 'Skip'}</button>
        </div>
      </article>
    </section>
  )
}

export function Journey({ target }: { target: string | null }) {
  const { rig, load } = useRig()
  const { picks, restart } = useProgress()
  const map = useMap(), toast = useToast()
  const [beat, setBeat] = useState(0)
  const [resume] = useState(() => (Object.keys(picks).length ? STOPS.find((s) => !picks[s.part])?.part ?? 'dawn' : null))
  const root = useRef<HTMLDivElement>(null), machine = useRef<HTMLDivElement>(null), clock = useRef<HTMLTimeElement>(null)
  const here = useRef(0)

  useGSAP(() => {
    const sections = gsap.utils.toArray<HTMLElement>('.beat', root.current)
    let centers: number[] = []
    const measure = () => { centers = sections.map((s) => s.getBoundingClientRect().top + scrollY + s.offsetHeight / 2) }
    const follow = () => {
      const mid = scrollY + innerHeight / 2
      let i = centers.findLastIndex((c) => c <= mid)
      const p = i < 0 ? 0 : i >= centers.length - 1 ? centers.length - 1 : i + (mid - centers[i]!) / (centers[i + 1]! - centers[i]!)
      i = Math.round(p)
      const a = Math.floor(p), from = minutes(BEATS[a]!.clock), to = minutes(BEATS[Math.min(BEATS.length - 1, a + 1)]!.clock)
      if (clock.current) clock.current.textContent = clockAt(from + (to - from) * (p - a))
      if (i !== here.current) { here.current = i; setBeat(i); history.replaceState(null, '', i ? '#/night/' + BEATS[i]!.id : '#/') }
    }
    const trigger = ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom bottom', onUpdate: follow, onRefresh: () => { measure(); follow() } })
    measure()
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('.chapter h2', root.current).forEach((h) => SplitText.create(h, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 0.9, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 78%' } }),
      }))
    })
    return () => { trigger.kill(); mm.revert() }
  }, { scope: root })

  // The machine turns to a new angle for every beat.
  useGSAP(() => {
    const deep = beat / (BEATS.length - 1)
    gsap.to(machine.current, {
      rotationY: beat === 0 ? -20 : beat === BEATS.length - 1 ? 0 : (beat % 2 ? 1 : -1) * (9 + (beat % 3) * 5), rotationX: 6 + (beat % 4) * 2.5, rotationZ: (beat % 2 ? -1 : 1) * 1.2,
      scale: BEATS[beat]!.part ? 1 : 0.86, y: Math.sin(deep * 9) * 12, duration: calm() ? 0 : 1.1, ease: 'power3.inOut', overwrite: true,
    })
    say(LINES[BEATS[beat]!.id] ?? '', BEATS[beat]!.id === 'dawn' ? 'sleep' : 'calm', 4200)
  }, [beat])
  useEffect(() => perch(() => ((document.querySelector('.after')?.getBoundingClientRect().top ?? innerHeight) < innerHeight * 0.6 ? null : onTopOf('.machine', 0.78)())), [])
  useEffect(() => { if (target) scrollToBeat(target) }, [target])

  const share = useCallback(async () => {
    try { await navigator.clipboard.writeText(shareUrl(rig, '/bench/hooks')); toast('Link copied. It carries your whole setup.') } catch { toast('The browser blocked the clipboard.') }
  }, [rig, toast])
  const again = () => { const old = rig; load(STOCK); restart(); scrollToBeat('start'); toast('Back to 23:41 with a stock setup.', { label: 'Keep my setup', run: () => load(old) }) }
  const count = Object.keys(picks).length, now = BEATS[beat]!

  return (
    <div className="night" ref={root} data-sky={now.sky}>
      <Stage beat={beat} stage={machine} />
      <nav className="timeline-rail" aria-label="The night">
        <time ref={clock} aria-hidden="true">23:41</time>
        <ol>{BEATS.map((b, i) => (
          <li key={b.id} data-chapter={b.chapter || undefined}>
            <a href={i ? '#/night/' + b.id : '#/'} aria-current={i === beat ? 'step' : undefined} data-done={(b.part && !!picks[b.part]) || undefined}
              onClick={(e) => { e.preventDefault(); scrollToBeat(b.id) }}><span>{b.part ? partById(b.part)!.name : b.id === 'start' ? 'Start' : b.id === 'dawn' ? 'Dawn' : CHAPTERS.find((c) => c.id === b.chapter)!.group}</span></a>
          </li>
        ))}</ol>
      </nav>

      <section className="beat opening" id="beat-start" data-beat="start" tabIndex={-1}>
        <div className="opening-text">
          <h1>It is 23:41, and at midnight the shop forgets every cart.</h1>
          <p>You have one night and a stock copy of Claude Code. Make sixteen choices, build the machine that fixes it, and take the real config files home.</p>
          <div className="actions">
            {resume ? <button type="button" className="btn primary big" onClick={() => scrollToBeat(resume)}>{resume === 'dawn' ? 'See your machine' : 'Continue at ' + STOPS.find((s) => s.part === resume)!.clock}</button>
              : <button type="button" className="btn primary big" onClick={() => scrollToBeat('look')}>Start the night</button>}
            <button type="button" className="btn big" onClick={map}>See all sixteen parts</button>
          </div>
        </div>
      </section>

      {CHAPTERS.map((c, ci) => (
        <div key={c.id}>
          <section className="beat chapter" id={'beat-' + c.id} data-beat={c.id} tabIndex={-1}>
            <div><p className="chapter-clock">{c.clock}</p><h2>{c.title}</h2><p>{c.line}</p></div>
          </section>
          {c.stops.map((s, i) => <StopCard key={s.part} stop={s} next={c.stops[i + 1]?.part ?? CHAPTERS[ci + 1]?.id ?? 'dawn'} />)}
        </div>
      ))}

      <section className="beat dawn" id="beat-dawn" data-beat="dawn" tabIndex={-1}>
        <div className="dawn-card">
          <p className="chapter-clock">06:12</p>
          <h2>Every cart made it to morning.</h2>
          <p>{count === 16 ? 'You decided all sixteen parts. This machine is yours.' : count ? `You decided ${count} of sixteen parts. The rest are still stock.` : 'You walked the whole night without touching a thing. The machine is still stock.'}</p>
          <ul className="dawn-list">{STOPS.map((s) => {
            const c = s.choices.find((x) => x.id === picks[s.part])
            return <li key={s.part}><a href={'#/bench/' + s.part}><span>{partById(s.part)!.name}</span><b>{c ? (inEffect(rig, s, c.id) ? c.label : 'Changed on the bench') : 'Not decided'}</b></a></li>
          })}</ul>
          <div className="actions">
            <button type="button" className="btn primary big" onClick={() => go('/bench/hooks')}>Run it on the bench</button>
            <button type="button" className="btn big" onClick={() => void share()}><Icon name="link" />Copy a link to it</button>
            <button type="button" className="btn quiet big" onClick={again}>Start over</button>
          </div>
        </div>
      </section>
    </div>
  )
}
