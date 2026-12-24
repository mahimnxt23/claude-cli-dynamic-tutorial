const PATHS = {
  check: 'M4 10.5l4 4 8-9', x: 'M5 5l10 10M15 5L5 15', plus: 'M10 4v12M4 10h12', chevron: 'M5 8l5 5 5-5', back: 'M12 5l-5 5 5 5',
  play: 'M6 4l10 6-10 6z', pause: 'M7 4v12M13 4v12', again: 'M15.5 10a5.5 5.5 0 1 1-1.8-4.1M15.8 3v3.6h-3.6', grip: 'M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01',
  copy: 'M7 7V4h9v9h-3M4 7h9v9H4z', down: 'M10 3v10M5.5 9l4.5 4.5L14.5 9M4 17h12', link: 'M8.5 11.5l3-3M7 9L5 11a2.8 2.8 0 0 0 4 4l2-2M13 11l2-2a2.8 2.8 0 0 0-4-4L9 7',
  menu: 'M3 6h14M3 10h14M3 14h14', ext: 'M8 5H5v10h10v-3M11 4h5v5M16 4l-7 7', swap: 'M4 7h11l-3-3M16 13H5l3 3', fast: 'M3 5l6 5-6 5zM11 5l6 5-6 5z',
} as const
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const solid = name === 'play' || name === 'fast'
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill={solid ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth={name === 'grip' ? 2.6 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** The site's own mark: a dial turned off its stop. */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M5.6 18.4a9 9 0 1 1 12.8 0" /><path className="mark-needle" d="M12 12l4.2-4.2" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}
