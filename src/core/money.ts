/** Money is a plain integer number of đồng. There is no smaller unit, so nothing is ever a fraction. */
export const MAX_AMOUNT = 10_000_000_000

export function isAmount(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_AMOUNT
}

export function sum(values: Iterable<number>): number {
  let total = 0
  for (const value of values) total += value
  return total
}

const grouped = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** 1234567 → "1.234.567 ₫". The Vietnamese grouping is used in both languages because it is what price tags show. */
export function formatVnd(amount: number): string {
  return `${grouped.format(amount)}\u00a0₫`
}

export function formatNumber(amount: number): string {
  return grouped.format(amount)
}
