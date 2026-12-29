import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { formatNumber, MAX_AMOUNT } from '@/core/money'
import { parseAmount } from '@/core/parse-amount'

test.each([
  ['120000', 120_000],
  ['120.000', 120_000],
  ['1.250.000 ₫', 1_250_000],
  ['120k', 120_000],
  ['12,5k', 12_500],
  ['120 nghìn', 120_000],
  ['1tr', 1_000_000],
  ['1tr2', 1_200_000],
  ['1tr25', 1_250_000],
  ['1tr05', 1_050_000],
  ['1,5 triệu', 1_500_000],
  ['2 củ', 2_000_000],
  ['35k + 20k', 55_000],
])('reads %s', (text, expected) => {
  expect(parseAmount(text)).toBe(expected)
})

test.each(['', '0', '-5', '1.5', '12.34.56', 'abc', '1k+', '1,5tr2', '99999999999', '1.2345k'])(
  'does not guess at %j',
  (text) => {
    expect(parseAmount(text)).toBeNull()
  },
)

test('reads back every amount the app prints', async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: MAX_AMOUNT }), (amount) => {
      expect(parseAmount(formatNumber(amount))).toBe(amount)
    }),
  )
})
