import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { calm } from '../state/route'

const STEPS = [
  { on: '.panel-in', title: 'Change something here', text: 'Every part has its own controls and one small goal. Stuck? "Show me" does it for you.' },
  { on: '.stage .term', title: 'Watch it happen here', text: 'A simulated session replays with your setup. When it asks a question, you answer it.' },
  { on: '.dock', title: 'Find out why', text: 'Each surprise is explained, with a link to the setting behind it. "Your files" holds the real config.' },
]

/** Three short notes beside the thing they describe. The page stays usable. */
export function Tour({ onEnd }: { onEnd: () => void }) {
  const [i, setI] = useState(0)
  const [box, setBox] = useState<DOMRect | null>(null)
  const next = useRef<HTMLButtonElement>(null)
  const step = STEPS[i]!
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(step.on)
    if (!el) return
    if (innerWidth <= 860) el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    const place = () => setBox(el.getBoundingClientRect())
    place()
    addEventListener('scroll', place, true); addEventListener('resize', place)
    return () => { removeEventListener('scroll', place, true); removeEventListener('resize', place) }
  }, [step])
  useEffect(() => { next.current?.focus({ preventScroll: true }) }, [i])
  if (!box) return null
  const top = Math.max(64, box.top + 6), bottom = Math.min(innerHeight - 8, box.bottom - 6)
  return (
    <div className="tour" onKeyDown={(e) => { if (e.key === 'Escape') onEnd() }}>
      <div className="tour-ring" style={{ left: box.left + 6, width: box.width - 12, top, height: Math.max(40, bottom - top) }} />
      <div className="tour-card" role="group" aria-label="How the bench works" style={innerWidth > 860 ? { left: Math.min(innerWidth - 340, Math.max(16, box.left + 28)), top: Math.min(innerHeight - 230, Math.max(76, bottom - 210)) } : undefined}>
        <div role="status"><b>{step.title}</b><p>{step.text}</p></div>
        <div className="tour-row">
          <span>{i + 1} of {STEPS.length}</span>
          <button type="button" className="btn quiet" onClick={onEnd}>Skip</button>
          <button type="button" className="btn primary" ref={next} onClick={() => (i + 1 < STEPS.length ? setI(i + 1) : onEnd())}>{i + 1 < STEPS.length ? 'Next' : 'Start'}</button>
        </div>
      </div>
    </div>
  )
}
