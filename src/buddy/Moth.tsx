import { gsap } from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { calm } from '../state/route'
import { lint, onLint, say } from './lint'

const KEY = 'tinkerbench:lint'
const PETS = ['I am a moth. Technically, a bug.', 'I ate a sweater once. No regrets.', 'Your terminal is very warm.', 'I only look at the bright parts.', 'Pet me again. I will allow it.']

/** Lint the moth: flies to whatever matters now and has short opinions about it. */
export function Lint() {
  const [asleep, setAsleep] = useState(() => { try { return localStorage.getItem(KEY) === 'asleep' } catch { return false } })
  const [words, setWords] = useState('')
  const [mood, setMood] = useState(lint.mood)
  const [left, setLeft] = useState(false)
  const root = useRef<HTMLElement>(null)
  const pets = useRef(0)
  useEffect(() => { try { localStorage.setItem(KEY, asleep ? 'asleep' : 'awake') } catch { /* private mode */ } }, [asleep])
  useEffect(() => onLint(() => { setWords(lint.words); setMood(lint.mood) }), [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const at = { x: innerWidth - 60, y: innerHeight - 50 }, speed = { x: 0, y: 0 }
    let resting = false, side = false
    const tick = (time: number, delta: number) => {
      const home = { x: innerWidth - 48, y: innerHeight - 40 }
      const goal = (!asleep && lint.spot()) || home, still = calm(), dt = Math.min(delta, 50) / 1000
      const x = Math.min(innerWidth - 36, Math.max(36, goal.x)), y = Math.min(innerHeight - 30, Math.max(84, goal.y))
      if (still) { at.x = x; at.y = y } else {
        const far = Math.hypot(x - at.x, y - at.y)
        // A loose spring plus a wobble that fades near the goal reads as a moth, not as a cursor.
        speed.x += ((x - at.x) * 16 - speed.x * 6.5) * dt; speed.y += ((y - at.y) * 16 - speed.y * 6.5) * dt
        at.x += speed.x * dt; at.y += speed.y * dt
        const loose = Math.min(1, far / 90)
        gsap.set(el, { x: at.x + Math.sin(time * 9) * 9 * loose, y: at.y + Math.sin(time * 13) * 13 * loose, rotation: gsap.utils.clamp(-28, 28, speed.x * 0.035) })
        if (resting !== far < 14) { resting = far < 14; el.dataset.resting = String(resting) }
      }
      if (still) { gsap.set(el, { x: at.x, y: at.y, rotation: 0 }); el.dataset.resting = 'true' }
      if (side !== at.x > innerWidth - 300) { side = !side; setLeft(side) }
      if (lint.words && performance.now() > lint.until) { lint.words = ''; lint.mood = 'calm'; setWords(''); setMood('calm') }
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [asleep])

  const pet = () => { if (asleep) { setAsleep(false); say('I was not asleep.', 'cheer') } else say(PETS[pets.current++ % PETS.length]!, 'cheer') }
  return (
    <aside aria-label="Lint the moth" className="lint" ref={root} data-mood={asleep ? 'sleep' : mood} data-left={left || undefined}>
      <button type="button" className="lint-body" onClick={pet} aria-label={asleep ? 'Wake Lint the moth' : 'Pet Lint the moth'}>
        <svg width="58" height="50" viewBox="0 0 58 50" aria-hidden="true">
          <g className="lint-wing lint-wing-l"><path d="M28 24C20 6 5 4 3 13c-1 8 9 14 24 14z" fill="#e8c9a8" /><path d="M27 27C14 27 8 34 12 40c4 5 13 0 16-10z" fill="#cc785c" /><circle cx="13" cy="15" r="3.6" fill="#252320" /></g>
          <g className="lint-wing lint-wing-r"><path d="M30 24C38 6 53 4 55 13c1 8-9 14-24 14z" fill="#e8c9a8" /><path d="M31 27c13 0 19 7 15 13-4 5-13 0-16-10z" fill="#cc785c" /><circle cx="45" cy="15" r="3.6" fill="#252320" /></g>
          <path d="M26 13C24 7 21 5 18 5M32 13c2-6 5-8 8-8" stroke="#8c6f58" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <rect x="22.5" y="12" width="13" height="28" rx="6.5" fill="#faf1e2" stroke="#8c6f58" strokeWidth="1.2" />
          <path d="M24 29h10M24.6 33.5h8.8" stroke="#d9bfa2" strokeWidth="1.8" strokeLinecap="round" />
          <g className="lint-eyes" fill="#141413"><circle cx="26.2" cy="19.5" r="2.1" /><circle cx="31.8" cy="19.5" r="2.1" /></g>
        </svg>
      </button>
      {words && !asleep && (
        <div className="lint-says"><span>{words}</span><button type="button" onClick={() => { setAsleep(true); lint.words = ''; setWords('') }}>Let Lint sleep</button></div>
      )}
    </aside>
  )
}
