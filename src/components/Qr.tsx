'use client'

import QRCode from 'qrcode'
import { useMemo } from 'react'

const QUIET = 4 // blank modules around the code, required for scanners

function matrix(text: string) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  return { size: modules.size, dark: (x: number, y: number) => Boolean(modules.get(y, x)) }
}

/** Always black on white, in both themes: many scanners cannot read an inverted code. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { path, side } = useMemo(() => {
    const { size, dark } = matrix(text)
    let path = ''
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) if (dark(x, y)) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`
    return { path, side: size + QUIET * 2 }
  }, [text])
  return (
    <svg className="qr" viewBox={`0 0 ${side} ${side}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${side}v${side}H0z`} />
      <path fill="#000" d={path} />
    </svg>
  )
}

/** Draws the code with its details underneath and downloads it, for people paying from the same phone. */
export function saveQrImage(text: string, lines: string[], fileName: string): void {
  const { size, dark } = matrix(text)
  const scale = 14
  const side = (size + QUIET * 2) * scale
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side + lines.length * 44 + 24
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (dark(x, y)) context.fillRect((x + QUIET) * scale, (y + QUIET) * scale, scale, scale)
  context.textAlign = 'center'
  lines.forEach((line, index) => {
    context.font = `${index === 0 ? '600 34px' : '26px'} "Be Vietnam Pro", sans-serif`
    context.fillText(line, side / 2, side + 20 + index * 44, side - 40)
  })
  canvas.toBlob((blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = fileName
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  })
}
