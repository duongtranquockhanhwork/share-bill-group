import { isAmount, sum } from './money.ts'

export const SPLIT_MODES = ['equal', 'shares', 'exact'] as const
export type SplitMode = (typeof SPLIT_MODES)[number]

/** `value` is ignored for "equal", a number of parts for "shares" and an amount in đồng for "exact". */
export interface SplitInput {
  memberId: string
  value: number
}

export interface Share {
  memberId: string
  owed: number
}

export const MAX_PARTS = 1_000

export type SplitProblem = 'amount' | 'nobody' | 'duplicate' | 'parts' | 'exact-total'

export class SplitError extends Error {
  constructor(readonly problem: SplitProblem) {
    super(`Cannot split: ${problem}`)
  }
}

/**
 * Turns one expense into what each person owes. The result always adds up to `amount` exactly.
 *
 * Uses the largest remainder method: everyone gets their share rounded down, then the leftover đồng
 * go one each to the people who lost the most in rounding. Ties are broken by hashing the expense id
 * with the member id, so the odd đồng does not land on the same person every time, and the browser's
 * preview and the server always agree.
 */
export function split(amount: number, mode: SplitMode, inputs: SplitInput[], seed: string): Share[] {
  if (!isAmount(amount)) throw new SplitError('amount')
  if (inputs.length === 0) throw new SplitError('nobody')
  if (new Set(inputs.map((input) => input.memberId)).size !== inputs.length) throw new SplitError('duplicate')

  if (mode === 'exact') {
    const valid = inputs.every(({ value }) => isAmount(value))
    if (!valid || sum(inputs.map((input) => input.value)) !== amount) throw new SplitError('exact-total')
    return inputs.map(({ memberId, value }) => ({ memberId, owed: value }))
  }

  const parts = inputs.map(({ value }) => (mode === 'equal' ? 1 : value))
  if (!parts.every((part) => Number.isInteger(part) && part > 0 && part <= MAX_PARTS)) throw new SplitError('parts')
  const totalParts = sum(parts)

  // amount * part stays below 10^13, far inside the range where a double holds integers exactly.
  const rows = inputs.map(({ memberId }, index) => {
    const product = amount * (parts[index] ?? 0)
    return {
      memberId,
      owed: Math.floor(product / totalParts),
      remainder: product % totalParts,
      tie: hash(seed + memberId),
    }
  })

  const leftover = amount - sum(rows.map((row) => row.owed))
  const order = [...rows].sort(
    (a, b) => b.remainder - a.remainder || a.tie - b.tie || (a.memberId < b.memberId ? -1 : 1),
  )
  for (const row of order.slice(0, leftover)) row.owed += 1

  return rows.map(({ memberId, owed }) => ({ memberId, owed }))
}

/** FNV-1a with a final mix. Only spreads ties around; nothing about it needs to be secret. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return (h ^ (h >>> 13)) >>> 0
}
