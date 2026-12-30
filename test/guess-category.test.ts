import { expect, test } from 'vitest'
import { guessCategory } from '@/core/guess-category'

test.each([
  ['Cà phê săn mây', 'drinks'],
  ['Nước mía', 'drinks'],
  ['Vé xe khứ hồi', 'transport'],
  ['grab ra sân bay', 'transport'],
  ['Homestay 2 đêm', 'stay'],
  ['Vé tham quan', 'tickets'],
  ['Dâu tây, mứt mang về', 'shopping'],
  ['LẨU GÀ LÁ É', 'food'],
  ['Dinner by the lake', 'food'],
])('%s is %s', (title, category) => {
  expect(guessCategory(title)).toBe(category)
})

test('works for people who type without marks', () => {
  expect(guessCategory('ve xe')).toBe('transport')
  expect(guessCategory('tien phong')).toBe('stay')
})

test('does not mistake one word for another', () => {
  expect(guessCategory('Mang đồ về')).toBeNull() // "về" is not "vé"
  expect(guessCategory('Xem đá bóng')).toBeNull() // "xem" is not "xe"
  expect(guessCategory('Khoản chung')).toBeNull()
})
