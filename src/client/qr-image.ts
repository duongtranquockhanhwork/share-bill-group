import { qrModules } from '@/core/qr'

const FONT = '"Be Vietnam Pro", sans-serif'
const SCALE = 14
const LINE = 46

/** Draws the code with its details underneath, for sending to someone or for paying from the same phone. */
export async function qrImage(text: string, lines: string[], fileName: string): Promise<File | null> {
  const { side, dark } = qrModules(text)
  const width = side * SCALE
  const fonts = lines.map((_, index) => (index === 0 ? `600 36px ${FONT}` : `500 28px ${FONT}`))
  // Fonts arrive in pieces, and a canvas does not wait for the piece with the Vietnamese letters.
  await Promise.all(fonts.map((font, index) => document.fonts.load(font, lines[index]))).catch(() => {})

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width + lines.length * LINE + 24
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  for (const { x, y } of dark) context.fillRect(x * SCALE, y * SCALE, SCALE, SCALE)
  context.textAlign = 'center'
  lines.forEach((line, index) => {
    context.font = fonts[index] ?? FONT
    context.fillText(line, width / 2, width + 14 + index * LINE, width - 40)
  })
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  return blob && new File([blob], fileName, { type: 'image/png' })
}

/**
 * Phones can hand a picture to a chat app, or to the photo library, where banking apps look for codes. An
 * ordinary download on an iPhone ends up in Files instead.
 */
export function canShareImages(): boolean {
  const sample = new File([''], 'a.png', { type: 'image/png' })
  return matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [sample] }))
}

export function shareImage(file: File): void {
  navigator.share({ files: [file] }).catch(() => {}) // also ends up here when the person closes the share sheet
}

export function saveImage(file: File): void {
  saveFile(file, file.name)
}

export function saveFile(blob: Blob, fileName: string): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
