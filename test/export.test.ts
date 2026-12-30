import { expect, test } from 'vitest'
import { groupSheets } from '@/client/excel'
import { dayText } from '@/client/i18n'
import { summaryText } from '@/client/summary'
import { balances } from '@/core/balances'
import type { Group } from '@/core/model'
import { settle } from '@/core/settle'
import { columnName, xlsxParts } from '@/core/xlsx'
import { messages } from '@/i18n'
import { openDb } from '@/server/db'
import { Groups } from '@/server/groups'

const t = messages('vi')
const link = 'https://example.test/g/abc'

/** An paid 100.000 for three people, and Bình has paid An 20.000 back. */
function example(): Group {
  const groups = new Groups(openDb(':memory:'), () => new Date('2026-12-20T03:00:00Z'))
  const { token, members } = groups.create({ name: 'Cắm trại', members: ['An', 'Bình', 'Chi'] })
  const [an = '', binh = ''] = members.map((member) => member.id)
  groups.addExpense(token, {
    id: '00000000-0000-4000-8000-000000000001',
    actorId: an,
    title: '=1+1 <Lều & bạt>',
    category: 'stay',
    amount: 100_000,
    payerId: an,
    mode: 'equal',
    spentOn: '2026-12-19',
    shares: members.map(({ id }) => ({ memberId: id, value: 1 })),
  })
  return groups.addPayment(token, {
    id: '00000000-0000-4000-8000-000000000002',
    actorId: an,
    fromId: binh,
    toId: an,
    amount: 20_000,
    paidOn: '2026-12-20',
  })
}

function planOf({ members, expenses, payments }: Group) {
  return settle(
    balances(
      members.map((member) => member.id),
      expenses,
      payments,
    ),
  )
}

test('the spreadsheet has every expense and transfer, and its totals agree', () => {
  const group = example()
  const [expenses, transfers] = groupSheets(group, planOf(group), t)
  expect(expenses?.head).toEqual(['Ngày', 'Tên khoản', 'Loại', 'Người trả', 'Số tiền', 'An', 'Bình', 'Chi'])
  expect(expenses?.rows).toHaveLength(1)
  expect(expenses?.rows[0]?.slice(0, 5)).toEqual([{ day: '2026-12-19' }, '=1+1 <Lều & bạt>', 'Chỗ ở', 'An', 100_000])
  const totals = new Map(expenses?.foot?.map((row) => [row[1], row.slice(5) as number[]]))
  const add = (row: number[] = []) => row.reduce((sum, value) => sum + value, 0)
  expect(add(totals.get(t.spent))).toBe(100_000)
  expect(totals.get(t.paid)).toEqual([100_000, 0, 0])
  expect(totals.get(t.sent)).toEqual([0, 20_000, 0])
  expect(totals.get(t.received)).toEqual([20_000, 0, 0])
  expect(add(totals.get(t.difference))).toBe(0)
  for (const member of [0, 1, 2]) {
    const value = (label: string) => totals.get(label)?.[member] ?? 0
    expect(value(t.difference)).toBe(value(t.paid) - value(t.spent) + value(t.sent) - value(t.received))
  }

  expect(transfers?.rows.map((row) => [row[1], row[2], row[4]])).toEqual([
    ['Bình', 'An', 'Đã chuyển'],
    ['Chi', 'An', 'Chưa chuyển'],
    ['Bình', 'An', 'Chưa chuyển'],
  ])
})

test('spreadsheet text is escaped and never becomes a formula', () => {
  const group = example()
  const sheet = xlsxParts(groupSheets(group, planOf(group), t))['xl/worksheets/sheet1.xml'] ?? ''
  expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;Lều &amp; bạt&gt;</t>')
  expect(sheet).not.toContain('<f>')
  // Excel counts days: 2026-12-19 is day 46375.
  expect(sheet).toContain('<v>46375</v>')
})

test('characters that XML forbids are left out, emoji stay', () => {
  const sheet = { name: 'A', head: ['a\u0000b\u000bc', '🏕️ lều', 'x\ud83c'], rows: [] }
  const xml = xlsxParts([sheet])['xl/worksheets/sheet1.xml'] ?? ''
  expect([...xml.matchAll(/preserve">([^<]*)</g)].map((match) => match[1])).toEqual(['abc', '🏕️ lều', 'x\ufffd'])
})

test('days are written the same way in every browser', () => {
  expect(dayText('2026-12-20', t.weekdays)).toBe('CN, 20/12')
  expect(dayText('2026-01-05', messages('en').weekdays)).toBe('Mon, 05/01')
})

test('columns are named like in Excel', () => {
  expect([0, 25, 26, 51, 52, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA'])
})

test('the summary can be read without opening the app', () => {
  const group = example()
  const chi = group.expenses[0]?.shares[2]?.owed ?? 0
  const text = summaryText(group, planOf(group), link, t)
  expect(text).toContain('CẮM TRẠI\nTổng chi 100.000\u00a0₫, 3 người.')
  expect(text).toContain(`• Chi → An: ${chi.toLocaleString('vi-VN')}\u00a0₫`)
  expect(text.endsWith(link)).toBe(true)

  const nobody = { ...group, expenses: [], payments: [] }
  expect(summaryText(nobody, planOf(nobody), link, t)).toContain('Cả nhóm đã sòng phẳng.')
})
