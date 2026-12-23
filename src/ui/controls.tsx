import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { calm } from '../state/route'
import { Icon } from './Icon'

/** Closes a popup on an outside press or when focus leaves it. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => { if (!ref.current?.contains(e.target as Node)) latest.current() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside) }
  }, [open, ref])
}

export interface Option<T extends string> { value: T; label: string; hint?: string }

export function Select<T extends string>({ label, value, options, onChange, hideLabel, placeholder, align = 'start' }: {
  label: string; value: T | null; options: Option<T>[]; onChange: (v: T) => void; hideLabel?: boolean; placeholder?: string; align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const id = useId()
  useDismiss(root, open, () => setOpen(false))
  useEffect(() => { if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' }) }, [open, active])
  const show = () => { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true) }
  const pick = (i: number) => { const o = options[i]; if (o) onChange(o.value); setOpen(false) }
  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show() }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false) }
    else if (e.key === 'Tab') setOpen(false)
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1) }
    else if (e.key.length === 1) {
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + e.key.toLowerCase(), at: now }
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text))
      if (i >= 0) setActive(i)
    }
  }
  return (
    <div className="select" ref={root} data-open={open || undefined}>
      <span id={id + 'l'} className={hideLabel ? 'sr' : 'field-label'}>{label}</span>
      <button type="button" className="select-button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-labelledby={id + 'l ' + id + 'v'}
        aria-activedescendant={open ? id + active : undefined} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span id={id + 'v'}>{options.find((o) => o.value === value)?.label ?? placeholder}</span><Icon name="chevron" size={14} />
      </button>
      {open && (
        <ul className="select-list" role="listbox" id={id} ref={listRef} aria-labelledby={id + 'l'} data-align={align}>
          {options.map((o, i) => (
            <li key={o.value} id={id + i} role="option" aria-selected={o.value === value} data-active={i === active || undefined}
              onPointerMove={() => setActive(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(i)}>
              <span>{o.label}{o.hint && <small>{o.hint}</small>}</span>{o.value === value && <Icon name="check" size={14} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Switch({ label, line, checked, onChange, aside }: { label: ReactNode; line?: ReactNode; checked: boolean; onChange: (v: boolean) => void; aside?: ReactNode }) {
  return (
    <label className="row">
      <span className="row-text"><span className="row-label">{label}</span>{line && <span className="row-line">{line}</span>}</span>
      {aside}
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: (Option<T> & { aside?: ReactNode })[]; onChange: (v: T) => void }) {
  const name = useId()
  return (
    <fieldset className="choices">
      <legend className="sr">{label}</legend>
      {options.map((o) => (
        <label className="row" key={o.value}>
          <input type="radio" className="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span className="row-text"><span className="row-label">{o.label}</span>{o.hint && <span className="row-line">{o.hint}</span>}</span>
          {o.aside}
        </label>
      ))}
    </fieldset>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange, hideLabel }: { label: string; value: T; options: Option<T>[]; onChange: (v: T) => void; hideLabel?: boolean }) {
  const name = useId()
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const place = () => {
      const on = box.querySelector<HTMLElement>('label:has(:checked)')
      if (!on) return
      box.style.setProperty('--x', on.offsetLeft + 'px')
      box.style.setProperty('--w', on.offsetWidth + 'px')
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(box)
    return () => watch.disconnect()
  }, [value])
  return (
    <fieldset className="segmented-wrap">
      <legend className={hideLabel ? 'sr' : 'field-label'}>{label}</legend>
      <div className="segmented" ref={ref}>
        {options.map((o) => (
          <label key={o.value}><input type="radio" className="sr" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />{o.label}</label>
        ))}
      </div>
    </fieldset>
  )
}

export function Field({ label, value, onChange, onEnter, placeholder, mono, action, hideLabel, max = 120 }: {
  label: string; value: string; onChange: (v: string) => void; onEnter?: () => void; placeholder?: string; mono?: boolean; action?: ReactNode; hideLabel?: boolean; max?: number
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr' : 'field-label'}>{label}</label>
      <div className="field-row">
        <input id={id} className={mono ? 'text mono' : 'text'} type="text" value={value} placeholder={placeholder} maxLength={max} autoComplete="off" spellCheck={false}
          onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }} />
        {action}
      </div>
    </div>
  )
}

/** Slides children to their new place when the order changes. */
export function useFlip<T extends HTMLElement>(order: string) {
  const ref = useRef<T>(null)
  const before = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const now = new Map<string, number>()
    for (const el of ref.current?.children ?? []) {
      const key = (el as HTMLElement).dataset.key
      if (!key) continue
      const y = (el as HTMLElement).offsetTop
      now.set(key, y)
      const old = before.current.get(key)
      if (!calm()) {
        if (old === undefined && before.current.size) el.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' })
        else if (old !== undefined && old !== y) el.animate([{ transform: `translateY(${old - y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' })
      }
    }
    before.current = now
  }, [order])
  return ref
}
