import { isAmount } from './money.ts'

const THOUSAND = ['k', 'ng', 'nghìn', 'ngàn']
const MILLION = ['tr', 'triệu', 'củ']

/** Whole part, decimals, unit, then what may follow a unit: "1tr2" or "1tr200k". */
const PRICE = new RegExp(
  `^(\\d{1,3}(?:[.,]\\d{3})+|\\d+)(?:[.,](\\d{1,2}))?` +
    `(?:(${[...THOUSAND, ...MILLION].join('|')})(?:(\\d{1,3})(${THOUSAND.join('|')})?)?)?$`,
)

/**
 * Reads an amount the way people in Vietnam type it: "120k", "1tr2", "1,5tr", "120.000", and small sums
 * such as "35k+20k", "250k-30k" (a voucher) or "45k x 3".
 * Returns null when the text is empty, ambiguous ("1.5" with no unit) or not a whole number of đồng.
 */
export function parseAmount(input: string): number | null {
  const text = input.normalize('NFC').toLowerCase().replace(/\s+/g, '').replace(/[–−]/g, '-').replace(/[×*]/g, 'x')
  // Every term starts with its sign, and the first one gets a "+". Whatever the pattern skips makes the text invalid.
  const terms = `+${text}`.match(/[+-][^+-]+/g) ?? []
  if (terms.join('') !== `+${text}`) return null
  let total = 0
  for (const term of terms) {
    const value = parseTerm(term.slice(1))
    if (value === null) return null
    total += term.startsWith('-') ? -value : value
  }
  return isAmount(total) ? total : null
}

/** One price, or a price and a count: "45kx3" and "3x45k" are the same. */
function parseTerm(term: string): number | null {
  const parts = term.split('x')
  if (parts.length === 1) return parsePrice(term)
  if (parts.length > 2) return null
  const count = parts.findIndex((part) => /^\d{1,3}$/.test(part))
  const price = parsePrice(parts[1 - count] ?? '')
  return count === -1 || price === null ? null : Number(parts[count]) * price
}

function parsePrice(price: string): number | null {
  const match = PRICE.exec(price.replace(/(₫|đ|d|đồng|vnd)$/, ''))
  if (!match) return null
  const [, whole = '', decimals, unitName, tail, tailUnit] = match
  const unit = !unitName ? 1 : MILLION.includes(unitName) ? 1_000_000 : 1_000
  let value = Number(whole.replace(/[.,]/g, '')) * unit
  if (tailUnit) {
    // "1tr200k" is a million and two hundred thousand. "5k200k" is not a price.
    if (unit !== 1_000_000 || decimals) return null
    value += Number(tail) * 1_000
  } else {
    // "1tr2" is 1.2 million and "1tr05" is 1.05 million: the tail reads as decimals.
    const fraction = decimals ?? tail
    if (fraction && (unit === 1 || (decimals && tail))) return null
    if (fraction) value += Number(fraction) * (unit / 10 ** fraction.length)
  }
  return Number.isSafeInteger(value) ? value : null
}
