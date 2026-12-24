import type { Mode, PartId } from '../rig/types'

export type DiffLine = [op: ' ' | '+' | '-', line: number, text: string]
export type Tone = 'ok' | 'error' | 'dim'

export interface AskOption { id: string; label: string; key?: string }
export interface Ask {
  kind: 'bash' | 'edit' | 'mcp' | 'question' | 'plan' | 'network' | 'human'
  title: string
  body: string[]
  note?: string
  question: string
  options: AskOption[]
}

export interface AgentRow { id: string; color: string; task: string; found: string; tools: number; tokens: string; ms: number }

/** One thing that happens in the simulated session. */
export type SimEvent =
  | { k: 'user'; text: string }
  | { k: 'think'; ms: number; tokens: number }
  | { k: 'say'; text: string }
  | { k: 'insight'; points: string[] }
  | { k: 'tool'; name: string; arg: string; out: string[]; tone: Tone; ms: number }
  | { k: 'diff'; id: string; verb: 'Update' | 'Write'; file: string; lines: DiffLine[] }
  | { k: 'patch'; id: string; lines: DiffLine[] }
  | { k: 'ask'; ask: Ask }
  | { k: 'agents'; rows: AgentRow[] }
  | { k: 'trace'; part: PartId; tone: 'did' | 'stopped' | 'missed' | 'warn'; title: string; detail: string }
  | { k: 'mode'; mode: Mode }
  | { k: 'done' }

export interface Stats {
  mode: Mode
  context: number
  cost: number
  seconds: number
  tools: number
  asked: number
  blocked: number
  added: number
  removed: number
}
