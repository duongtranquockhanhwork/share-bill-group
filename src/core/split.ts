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
 * The largest remainder method: whole numbers in proportion to `weights` that add up to exactly `total`.
 *
 * Everyone gets their share rounded down, then the leftover units go one each to those who lost the most in
 * rounding. Where two lost the same, the lower `ties` value goes first.
 */
export function apportion(total: number, weights: number[], ties: number[] = []): number[] {
  const all = sum(weights)
  const result = weights.map((weight) => Math.floor((total * weight) / all))
  const lost = weights.map((weight) => (total * weight) % all)
  const order = weights.map((_, index) => index)
  order.sort((a, b) => (lost[b] ?? 0) - (lost[a] ?? 0) || (ties[a] ?? a) - (ties[b] ?? b))
  for (const index of order.slice(0, total - sum(result))) result[index] = (result[index] ?? 0) + 1
  return result
}

/**
 * Turns one expense into what each person owes. The result always adds up to `amount` exactly.
 *
 * Ties are broken by hashing the expense id with the member id, so the odd đồng does not land on the same
 * person every time, and the browser's preview and the server always agree.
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

  // amount * part stays below 10^13, far inside the range where a double holds integers exactly.
  const ties = inputs.map(({ memberId }) => hash(seed + memberId))
  const owed = apportion(amount, parts, ties)
  return inputs.map(({ memberId }, index) => ({ memberId, owed: owed[index] ?? 0 }))
}

/** FNV-1a with a final mix. Only spreads ties around; nothing about it needs to be secret. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return (h ^ (h >>> 13)) >>> 0
}
