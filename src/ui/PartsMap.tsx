import { createContext, useCallback, useContext, useMemo, useRef, type MouseEvent, type ReactNode } from 'react'
import { PARTS } from '../rig/catalog'
import { summary } from '../rig/summary'
import { useProgress } from '../state/progress'
import { useRig } from '../state/rig'
import { Icon } from './Icon'

const Ctx = createContext<() => void>(() => {})
/** Opens the map of all sixteen parts from anywhere on the site. */
export const useMap = () => useContext(Ctx)

export function PartsMap({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { rig } = useRig()
  const { picks, solved } = useProgress()
  const open = useCallback(() => ref.current?.showModal(), [])
  const groups = useMemo(() => [...new Set(PARTS.map((p) => p.group))], [])
  // Browsers without closedby still close on a press outside the sheet.
  const outside = (e: MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) ref.current?.close()
  }
  const close = () => ref.current?.close()
  return (
    <Ctx value={open}>
      {children}
      <dialog className="map" ref={ref} aria-labelledby="map-title" onMouseDown={outside}>
        <div className="map-head">
          <div><h1 id="map-title">All sixteen parts</h1><p>Meet a part in the story, or open it on the bench and take it apart.</p></div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={close} autoFocus><Icon name="x" /></button>
        </div>
        <p className="map-count">{Object.keys(picks).length} of 16 decided in the story, {solved.length} of 16 goals solved on the bench</p>
        <div className="map-groups">
          {groups.map((g) => (
            <section key={g}><h2>{g}</h2>
              <ul>{PARTS.filter((p) => p.group === g).map((p) => (
                <li key={p.id}>
                  <div><b>{p.name}</b><span>{summary(rig, p.id)}</span></div>
                  <a href={'#/night/' + p.id} onClick={close}>{picks[p.id] && <Icon name="check" size={13} />}Story<span className="sr"> of {p.name}{picks[p.id] ? ', decided' : ''}</span></a>
                  <a href={'#/bench/' + p.id} onClick={close}>{solved.includes(p.id) && <Icon name="check" size={13} />}Bench<span className="sr"> for {p.name}{solved.includes(p.id) ? ', solved' : ''}</span></a>
                </li>
              ))}</ul>
            </section>
          ))}
        </div>
      </dialog>
    </Ctx>
  )
}
