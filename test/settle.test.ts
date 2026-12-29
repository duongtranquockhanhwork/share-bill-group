import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { balances } from '@/core/balances'
import { greedy, settle, type Transfer } from '@/core/settle'

/** Random balances that sum to zero. Small numbers make zero-sum subsets common, which is the hard case. */
const ledger = (maxPeople: number, size: number) =>
  fc.array(fc.integer({ min: -size, max: size }), { minLength: 1, maxLength: maxPeople - 1 }).map((values) => {
    const all = [...values, -values.reduce((a, b) => a + b, 0)]
    return new Map(all.map((value, index) => [`m${String(index).padStart(2, '0')}`, value]))
  })

function after(start: ReadonlyMap<string, number>, transfers: Transfer[]) {
  const result = new Map(start)
  for (const { fromId, toId, amount } of transfers) {
    result.set(fromId, (result.get(fromId) ?? 0) + amount)
    result.set(toId, (result.get(toId) ?? 0) - amount)
  }
  return [...result.values()]
}

/** An independent, slower answer: try every way to clear the first person against someone of the opposite sign. */
function fewestByBruteForce(values: number[]): number {
  const [first, ...rest] = values.filter((value) => value !== 0)
  if (first === undefined) return 0
  let best = Number.POSITIVE_INFINITY
  rest.forEach((other, index) => {
    if (Math.sign(other) === Math.sign(first)) return
    best = Math.min(best, 1 + fewestByBruteForce(rest.with(index, other + first)))
  })
  return best
}

describe('settle', () => {
  test('brings every balance to zero with positive amounts and at most n - 1 transfers', async () => {
    await fc.assert(
      fc.property(fc.oneof(ledger(12, 30), ledger(40, 5_000_000)), (start) => {
        const { transfers } = settle(start, 12)
        expect(after(start, transfers).every((value) => value === 0)).toBe(true)
        expect(transfers.every((transfer) => transfer.amount > 0 && transfer.fromId !== transfer.toId)).toBe(true)
        const unsettled = [...start.values()].filter((value) => value !== 0).length
        expect(transfers.length).toBeLessThanOrEqual(Math.max(0, unsettled - 1))
      }),
    )
  })

  test('uses the fewest transfers possible, compared with a brute force search', async () => {
    await fc.assert(
      fc.property(ledger(8, 8), (start) => {
        const plan = settle(start)
        expect(plan.optimal).toBe(true)
        expect(plan.transfers.length).toBe(fewestByBruteForce([...start.values()]))
      }),
      { numRuns: 1000 },
    )
  })

  test('beats the common greedy method when two separate circles exist', () => {
    // 9 = 7 + 2 and 5 + 3 = 8 are two circles, but greedy starts by sending the 8 to the 9 and mixes them.
    const start = new Map([
      ['a', 9],
      ['b', 5],
      ['c', 3],
      ['d', -7],
      ['e', -8],
      ['f', -2],
    ])
    expect(greedy([...start].map(([id, amount]) => ({ id, amount })))).toHaveLength(5)
    expect(settle(start).transfers).toHaveLength(4)
  })

  test('says so when a group is too big for the exact search', () => {
    const start = new Map(Array.from({ length: 21 }, (_, i) => [`m${i}`, i === 20 ? -210 : i + 1]))
    const plan = settle(start)
    expect(plan.optimal).toBe(false)
    expect(after(start, plan.transfers).every((value) => value === 0)).toBe(true)
  })

  test('refuses balances that do not sum to zero', () => {
    expect(() => settle(new Map([['a', 1]]))).toThrow('sum to zero')
  })
})

test('balances of any ledger sum to zero', async () => {
  const ids = ['a', 'b', 'c', 'd']
  const id = fc.constantFrom(...ids)
  const shares = fc.uniqueArray(fc.record({ memberId: id, owed: fc.integer({ min: 0, max: 1e9 }) }), {
    minLength: 1,
    selector: (share) => share.memberId,
  })
  const expense = fc
    .record({ payerId: id, shares })
    .map((e) => ({ ...e, amount: e.shares.reduce((total, share) => total + share.owed, 0) }))
  const payment = fc.record({ fromId: id, toId: id, amount: fc.integer({ min: 1, max: 1e9 }) })
  await fc.assert(
    fc.property(fc.array(expense), fc.array(payment), (expenses, payments) => {
      const values = [...balances(ids, expenses, payments).values()]
      expect(values.reduce((a, b) => a + b, 0)).toBe(0)
    }),
  )
})
