const NAMES: Record<string, string> = { ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', escape: 'escape', enter: 'enter', tab: 'tab', backspace: 'backspace', delete: 'delete' }

/** Turns a key press into the form keybindings.json uses, such as "ctrl+shift+k". Null while only modifiers are down. */
export function comboOf(e: Pick<globalThis.KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): string | null {
  if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'AltGraph', 'Dead', 'Process'].includes(e.key)) return null
  // Alt changes what e.key reports on macOS, so letters and digits come from the physical key there.
  const physical = e.altKey ? /^(?:Key|Digit)(\w)$/.exec(e.code)?.[1] : undefined
  const key = (physical ?? e.key).toLowerCase()
  return [e.ctrlKey && 'ctrl', e.altKey && 'meta', e.metaKey && 'cmd', e.shiftKey && 'shift', NAMES[key] ?? key].filter(Boolean).join('+')
}

export const prettyKey = (k: string) => k.split('+').map((p) => (p === 'meta' ? 'Alt' : p[0]?.toUpperCase() + p.slice(1))).join(' + ')

export function whyNot(combo: string): string | null {
  if (['ctrl+c', 'ctrl+d', 'ctrl+m', 'ctrl+i', 'ctrl+h', 'ctrl+['].includes(combo)) return `${prettyKey(combo)} is reserved. Claude Code or the terminal always handles it.`
  if (!combo.includes('+')) return 'A single key would fire while you type. Add Ctrl or Alt.'
  if (combo === 'ctrl+x') return 'Ctrl + X starts several built-in chords. You would have to unbind those first.'
  return null
}
export function careful(combo: string): string | null {
  if (combo === 'ctrl+b') return 'tmux uses Ctrl + B as its prefix.'
  if (combo === 'ctrl+a') return 'GNU screen uses Ctrl + A as its prefix.'
  if (combo === 'ctrl+z') return 'Ctrl + Z suspends programs on macOS and Linux.'
  return null
}
