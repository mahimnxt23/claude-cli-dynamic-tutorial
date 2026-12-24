import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

const read = () => location.hash.replace(/^#/, '').split('?')[0] || '/'
export const go = (path: string) => { location.hash = path }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The current hash route. Changes run inside a view transition where the browser has them. */
export function useRoute(): string {
  const [path, setPath] = useState(read)
  useEffect(() => {
    const onChange = () => {
      const next = read()
      const page = (p: string) => (p.split('/')[1] === 'bench' ? 'bench' : 'story')
      const moved = page(next) !== page(path)
      const apply = () => { flushSync(() => setPath(next)); if (moved && !next.startsWith('/night/')) scrollTo(0, 0) }
      // Focus follows the page, unless the visitor already clicked into it.
      const land = () => { const main = document.querySelector<HTMLElement>('main'); if (!main?.contains(document.activeElement)) main?.focus({ preventScroll: true }) }
      if (moved && 'startViewTransition' in document && !calm()) document.startViewTransition(apply).finished.then(land, land)
      else { apply(); if (moved) land() }
    }
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [path])
  return path
}
