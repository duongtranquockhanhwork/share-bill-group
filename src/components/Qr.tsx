'use client'

import { useMemo } from 'react'
import { qrModules } from '@/core/qr'

/** Always black on white, in both themes: many scanners cannot read an inverted code. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { side, dark } = useMemo(() => qrModules(text), [text])
  return (
    <svg className="qr" viewBox={`0 0 ${side} ${side}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${side}v${side}H0z`} />
      <path fill="#000" d={dark.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join('')} />
    </svg>
  )
}
