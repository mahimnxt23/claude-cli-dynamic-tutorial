import { useEffect } from 'react'
import type { PartId } from '../rig/types'
import type { SessionView } from '../sim/useSession'
import { useProgress } from '../state/progress'
import { useRig } from '../state/rig'
import { Icon } from '../ui/Icon'
import { MISSIONS } from './missions'

/** One goal per part. It watches the real run, so it cannot be ticked by hand. */
export function Mission({ part, session, onShow }: { part: PartId; session: SessionView; onShow: () => void }) {
  const { rig } = useRig()
  const { solved, solve } = useProgress()
  const m = MISSIONS[part]
  const done = solved.includes(part)
  const { status, ran, stats, trace } = session
  useEffect(() => {
    if (done) return
    const over = status === 'done' && ran !== null
    const run = { task: ran?.task ?? m.task, done: over, stats, traced: trace.map((t) => t.part) }
    if (m.solved(over ? ran.rig : rig, run)) solve(part)
  }, [done, m, part, ran, rig, solve, stats, status, trace])
  return (
    <div className="mission" data-done={done || undefined}>
      <div className="mission-ring" aria-hidden="true">{done && <Icon name="check" size={16} />}</div>
      <div role="status">
        <b>{done ? 'Solved' : 'Your goal'}</b>
        <p>{m.goal}</p>
        {done && <p className="mission-proof">{m.proof}</p>}
      </div>
      {!done && <button type="button" className="link" onClick={onShow}>Show me</button>}
    </div>
  )
}
