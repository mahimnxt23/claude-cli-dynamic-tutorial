import { MODELS, MODES, SPINNER_SETS } from './catalog'
import { STOCK } from './presets'
import type { PartId, Rig } from './types'

export const isChanged = (rig: Rig, part: PartId) => JSON.stringify(rig[part]) !== JSON.stringify(STOCK[part])
const count = (n: number, one: string, many = one + 's') => (n ? `${n} ${n === 1 ? one : many}` : 'None')

/** A few words on how a part is set, for lists. */
export function summary(rig: Rig, part: PartId): string {
  switch (part) {
    case 'theme': return rig.theme.name || 'Unnamed'
    case 'statusline': return rig.statusline.on ? count(rig.statusline.segments.length, 'segment') : 'Off'
    case 'spinner': return SPINNER_SETS[rig.spinner.set].label
    case 'style': return rig.style
    case 'memory': return count(rig.memory.length, 'rule')
    case 'credit': return { standard: 'Standard', off: 'Off', custom: 'Your own' }[rig.credit.mode]
    case 'mode': return MODES.find((m) => m.id === rig.mode)!.label
    case 'rules': return count(rig.rules.allow.length + rig.rules.ask.length + rig.rules.deny.length, 'rule')
    case 'sandbox': return rig.sandbox.on ? (rig.sandbox.autoAllow ? 'On, no prompts' : 'On') : 'Off'
    case 'hooks': return count(rig.hooks.length, 'hook')
    case 'skills': return count(rig.skills.on.length, 'skill')
    case 'agents': return count(rig.agents.on.length, 'agent')
    case 'mcp': return count(rig.mcp.length, 'server')
    case 'model': return `${MODELS.find((m) => m.id === rig.model.id)!.label}, ${rig.model.effort}`
    case 'keys': return Object.keys(rig.keys).length ? count(Object.keys(rig.keys).length, 'change') : 'Preset'
    case 'mods': return rig.mods.tally ? '/' + (rig.mods.command || 'tally') : 'None'
  }
}
