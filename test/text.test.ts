import { expect, test } from 'vitest'
import { finds, nameKey, withoutMarks } from '@/core/text'

test('removes marks from every Vietnamese letter', () => {
  expect(withoutMarks('Đường về quê hương ở Đắk Lắk')).toBe('Duong ve que huong o Dak Lak')
})

test('a search without marks finds everything it could mean', () => {
  expect(finds('lau', 'Lẩu gà lá é')).toBe(true)
  expect(finds('DA LAT', 'Vé đi Đà Lạt')).toBe(true)
  expect(finds('ve', 'Mứt mang về')).toBe(true)
  expect(finds('', 'Lẩu gà lá é')).toBe(true)
})

test('a search with marks means them', () => {
  expect(finds(' LẨU ', 'Lẩu gà lá é')).toBe(true)
  expect(finds('vé', 'Vé tham quan')).toBe(true)
  expect(finds('vé', 'Mứt mang về')).toBe(false)
  // Phones and Macs can send the same letter in two different forms.
  expect(finds('lẩu'.normalize('NFD'), 'Lẩu gà')).toBe(true)
})

test('names that look the same have the same key', () => {
  expect(nameKey(' MINH')).toBe(nameKey('minh'))
  expect(nameKey('Hà'.normalize('NFD'))).toBe(nameKey('hà'))
  expect(nameKey('Hà')).not.toBe(nameKey('Ha'))
})
