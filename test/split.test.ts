import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { MAX_AMOUNT, sum } from '@/core/money'
import { apportion, MAX_PARTS, type SplitInput, split } from '@/core/split'

const amount = fc.oneof(fc.integer({ min: 1, max: 2_000_000 }), fc.integer({ min: 1, max: MAX_AMOUNT }))
const people = fc.uniqueArray(fc.record({ memberId: fc.uuid(), value: fc.integer({ min: 1, max: MAX_PARTS }) }), {
  minLength: 1,
  maxLength: 30,
  selector: (input) => input.memberId,
})
const total = (shares: { owed: number }[]) => sum(shares.map((share) => share.owed))

test('percentages add up to 100', () => {
  expect(apportion(100, [1, 1, 1])).toEqual([34, 33, 33])
  expect(apportion(100, [4_200, 2_900, 2_115, 540, 400, 310])).toEqual([40, 28, 20, 5, 4, 3])
})

describe('split', () => {
  test('never loses or invents a đồng', async () => {
    await fc.assert(
      fc.property(amount, fc.constantFrom('equal', 'shares'), people, fc.uuid(), (vnd, mode, inputs, seed) => {
        const shares = split(vnd, mode, inputs, seed)
        expect(total(shares)).toBe(vnd)
        expect(shares.map((share) => share.memberId)).toEqual(inputs.map((input) => input.memberId))
      }),
    )
  })

  test('gives everyone their true share, rounded up or down by less than one đồng', async () => {
    await fc.assert(
      fc.property(amount, people, fc.uuid(), (vnd, inputs, seed) => {
        const allParts = BigInt(sum(inputs.map((input) => input.value)))
        for (const [index, share] of split(vnd, 'shares', inputs, seed).entries()) {
          // |owed - vnd * part / allParts| < 1, checked in exact integer arithmetic
          const part = BigInt(inputs[index]?.value ?? 0)
          const difference = BigInt(share.owed) * allParts - BigInt(vnd) * part
          expect(difference < allParts && difference > -allParts).toBe(true)
        }
      }),
    )
  })

  test('does not depend on the order people are listed in', async () => {
    const withOrder = people.chain((inputs) =>
      fc.tuple(fc.constant(inputs), fc.shuffledSubarray(inputs, { minLength: inputs.length })),
    )
    const sorted = (inputs: SplitInput[], vnd: number, seed: string) =>
      split(vnd, 'shares', inputs, seed).sort((a, b) => (a.memberId < b.memberId ? -1 : 1))
    await fc.assert(
      fc.property(amount, withOrder, fc.uuid(), (vnd, [inputs, shuffled], seed) => {
        expect(sorted(shuffled, vnd, seed)).toEqual(sorted(inputs, vnd, seed))
      }),
    )
  })

  test('passes the odd đồng around instead of always charging the same person', () => {
    const trio = ['an', 'binh', 'chi'].map((memberId) => ({ memberId, value: 1 }))
    const unlucky = { an: 0, binh: 0, chi: 0 } as Record<string, number>
    for (let i = 0; i < 3000; i++) {
      const extra = split(100_000, 'equal', trio, `expense-${i}`).find((share) => share.owed === 33_334)
      unlucky[extra?.memberId ?? ''] = (unlucky[extra?.memberId ?? ''] ?? 0) + 1
    }
    for (const count of Object.values(unlucky)) expect(count).toBeGreaterThan(850)
  })

  test('accepts exact amounts only when they add up', () => {
    const inputs = [
      { memberId: 'an', value: 70_000 },
      { memberId: 'binh', value: 30_000 },
    ]
    expect(total(split(100_000, 'exact', inputs, 'x'))).toBe(100_000)
    expect(() => split(100_001, 'exact', inputs, 'x')).toThrow('exact-total')
  })

  test.each([
    ['amount', 0, 'equal', [{ memberId: 'an', value: 1 }]],
    ['amount', 10.5, 'equal', [{ memberId: 'an', value: 1 }]],
    ['nobody', 1000, 'equal', []],
    ['parts', 1000, 'shares', [{ memberId: 'an', value: 0 }]],
    ['parts', 1000, 'shares', [{ memberId: 'an', value: 1.5 }]],
    [
      'duplicate',
      1000,
      'equal',
      [
        { memberId: 'an', value: 1 },
        { memberId: 'an', value: 1 },
      ],
    ],
  ] as const)('rejects bad input: %s', (problem, vnd, mode, inputs) => {
    expect(() => split(vnd, mode, [...inputs], 'x')).toThrow(problem)
  })
})
