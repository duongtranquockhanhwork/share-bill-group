import { isAmount } from './money.ts'

const UNITS: Record<string, number> = {
  '': 1,
  đ: 1,
  d: 1,
  vnd: 1,
  k: 1_000,
  ng: 1_000,
  nghìn: 1_000,
  ngàn: 1_000,
  tr: 1_000_000,
  triệu: 1_000_000,
  củ: 1_000_000,
}

const TERM = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?(đ|d|vnd|k|ng|nghìn|ngàn|tr|triệu|củ)?(\d{1,3})?$/

/**
 * Reads an amount the way people in Vietnam type it: "120k", "1tr2", "1,5tr", "120.000", "35k+20k".
 * Returns null when the text is empty, ambiguous ("1.5" with no unit) or not a whole number of đồng.
 */
export function parseAmount(input: string): number | null {
  const text = input.normalize('NFC').toLowerCase().replace(/₫/g, 'đ').replace(/\s+/g, '')
  if (!text) return null
  let total = 0
  for (const term of text.split('+')) {
    const value = parseTerm(term)
    if (value === null) return null
    total += value
  }
  return isAmount(total) ? total : null
}

function parseTerm(term: string): number | null {
  const match = TERM.exec(term)
  if (!match) return null
  const [, whole = '', decimals, unitName = '', tail] = match
  const unit = UNITS[unitName] ?? 1
  if (unit === 1 && (decimals || tail)) return null
  if (decimals && tail) return null
  // "1tr2" is 1.2 million and "1tr05" is 1.05 million: the tail reads as decimals.
  const fraction = decimals ?? tail ?? ''
  const value = Number(whole.replace(/[.,]/g, '')) * unit + Number(fraction || 0) * (unit / 10 ** fraction.length)
  return Number.isSafeInteger(value) ? value : null
}
