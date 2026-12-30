import QRCode from 'qrcode'

/** Blank modules around the code. Scanners need them to find the edges. */
export const QUIET = 4

/** The dark modules of a QR code. `side` counts modules across, including the blank border. */
export function qrModules(text: string): { side: number; dark: { x: number; y: number }[] } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const dark = []
  for (let y = 0; y < modules.size; y++)
    for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) dark.push({ x: x + QUIET, y: y + QUIET })
  return { side: modules.size + QUIET * 2, dark }
}
