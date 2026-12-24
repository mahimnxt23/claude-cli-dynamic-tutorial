import { useEffect, useRef } from 'react'
import { calm } from '../state/route'

const RULES: Record<string, RegExp> = {
  json: /(?<key>"(?:[^"\\]|\\.)*"(?=\s*:))|(?<str>"(?:[^"\\]|\\.)*")|(?<num>\b(?:true|false|null|\d+)\b)/g,
  js: /(?<com>\/\/.*)|(?<str>'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(?<key>\b(?:import|from|export|function|const|let|return|if|try|catch|async|await)\b)|(?<num>\b\d+\b)/g,
  md: /(?<com>^---$)|(?<key>^#.*$|^[a-z-]+(?=:))|(?<str>"[^"\n]*")/gm,
}

function paint(line: string, lang: string) {
  const re = RULES[lang === 'mjs' ? 'js' : lang] ?? RULES.md!
  const out: (string | { c: string; t: string })[] = []
  let at = 0
  for (const m of line.matchAll(re)) {
    if (m.index > at) out.push(line.slice(at, m.index))
    out.push({ c: Object.entries(m.groups!).find(([, v]) => v !== undefined)![0], t: m[0] })
    at = m.index + m[0].length
  }
  return [...out, line.slice(at)]
}

/** Read-only code. Lines that are new since the last render light up for a moment. */
export function Code({ text, lang }: { text: string; lang: string }) {
  const box = useRef<HTMLPreElement>(null)
  const old = useRef<{ lang: string; lines: Set<string> } | null>(null)
  const lines = text.replace(/\n$/, '').split('\n')
  useEffect(() => {
    const seen = old.current
    if (seen && !calm()) {
      let first: HTMLElement | null = null
      lines.forEach((l, i) => {
        if (seen.lines.has(l) || !l.trim()) return
        const el = box.current?.children[i] as HTMLElement | undefined
        el?.animate([{ background: 'rgb(204 120 92 / .5)' }, { background: 'transparent' }], { duration: 1400, easing: 'ease-out' })
        first ??= el ?? null
      })
      ;(first as HTMLElement | null)?.scrollIntoView({ block: 'nearest' })
    }
    old.current = { lang, lines: new Set(lines) }
  }, [text])
  return (
    <pre className="code" ref={box} tabIndex={0} aria-label="File contents">
      {lines.map((l, i) => <span className="code-line" key={i}>{paint(l, lang).map((p, j) => (typeof p === 'string' ? p : <span key={j} className={'c-' + p.c}>{p.t}</span>))}{'\n'}</span>)}
    </pre>
  )
}
