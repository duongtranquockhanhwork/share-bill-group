'use client'

import { type CSSProperties, useRef, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { setTheme, useDark } from './theme'

const MOON = [
  '....XXX....',
  '..XXX....X.',
  '.XXX....XXX',
  '.XX......X.',
  'XXX........',
  'XXX........',
  'XXX.......X',
  '.XXX....XX.',
  '.XXXXXXXXX.',
  '..XXXXXXX..',
  '....XXX....',
]
const SUN = [
  '.....X.....',
  '.X...X...X.',
  '..X.....X..',
  '....XXX....',
  '...XXXXX...',
  'XX.XXXXX.XX',
  '...XXXXX...',
  '....XXX....',
  '..X.....X..',
  '.X...X...X.',
  '.....X.....',
]

const cells = (rows: string[]) =>
  rows.flatMap((row, y) => [...row].flatMap((mark, x) => (mark === 'X' ? [{ x, y }] : [])))
const MOON_CELLS = cells(MOON)
const SUN_CELLS = cells(SUN)
const PIXELS = Array.from({ length: Math.max(MOON_CELLS.length, SUN_CELLS.length) }, (_, index) => index)

const spread = (size: number) => (Math.random() * 2 - 1) * size
const scatter = () => PIXELS.map(() => ({ dx: spread(16), dy: spread(14), delay: Math.random() * 120 }))

/** The pixel icon bursts apart, the theme changes, and the pixels gather into the other icon. */
export function ThemeSwitch() {
  const t = useMessages()
  const dark = useDark()
  const [phase, setPhase] = useState<'idle' | 'burst' | 'gather'>('idle')
  const [offsets, setOffsets] = useState<ReturnType<typeof scatter>>([])
  const busy = useRef(false)

  function toggle() {
    if (busy.current) return
    const next = dark ? 'light' : 'dark'
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setTheme(next)
    busy.current = true
    setOffsets(scatter())
    setPhase('burst')
    window.setTimeout(() => {
      setTheme(next)
      setPhase('gather')
    }, 260)
    window.setTimeout(() => {
      setPhase('idle')
      busy.current = false
    }, 860)
  }

  const icon = dark ? MOON_CELLS : SUN_CELLS
  const label = dark ? t.themeToLight : t.themeToDark
  return (
    <button
      type="button"
      className={`tswitch ${dark ? 'is-dark' : 'is-light'} ph-${phase}`}
      onClick={toggle}
      title={label}
      aria-label={label}
    >
      <span className="tswitch-knob">
        <span className="pix" aria-hidden>
          {PIXELS.map((index) => {
            const cell = icon[index]
            const offset = offsets[index]
            const style = {
              '--x': `${(cell?.x ?? 5) * 2}px`,
              '--y': `${(cell?.y ?? 5) * 2}px`,
              '--dx': `${offset?.dx ?? 0}px`,
              '--dy': `${offset?.dy ?? 0}px`,
              '--d': `${Math.round(offset?.delay ?? 0)}ms`,
              opacity: cell ? undefined : 0,
            } as CSSProperties
            return <i key={index} style={style} />
          })}
        </span>
      </span>
    </button>
  )
}
