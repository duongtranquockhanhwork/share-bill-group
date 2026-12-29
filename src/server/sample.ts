import { randomUUID } from 'node:crypto'
import type { Category, Group } from '@/core/model'
import type { SplitMode } from '@/core/split'
import type { Groups } from './groups'

interface SampleExpense {
  title: string
  category: Category
  amount: number
  payer: number
  day: number
  mode: SplitMode
  /** One value per member, 0 leaves that member out. */
  values: number[]
}

const PEOPLE = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Vy']
const ALL = [1, 1, 1, 1, 1, 1]

const TRIP: SampleExpense[] = [
  { title: 'Vé xe khứ hồi', category: 'transport', amount: 3_480_000, payer: 0, day: 0, mode: 'equal', values: ALL },
  { title: 'Homestay 2 đêm', category: 'stay', amount: 2_900_000, payer: 1, day: 0, mode: 'equal', values: ALL },
  { title: 'Lẩu gà lá é', category: 'food', amount: 865_000, payer: 2, day: 0, mode: 'equal', values: ALL },
  { title: 'Thuê 3 xe máy', category: 'transport', amount: 720_000, payer: 3, day: 1, mode: 'equal', values: ALL },
  {
    title: 'Cà phê săn mây',
    category: 'drinks',
    amount: 310_000,
    payer: 4,
    day: 1,
    mode: 'exact',
    values: [55_000, 45_000, 60_000, 45_000, 50_000, 55_000],
  },
  {
    title: 'Vé tham quan',
    category: 'tickets',
    amount: 400_000,
    payer: 5,
    day: 1,
    mode: 'equal',
    values: [1, 0, 1, 0, 1, 1],
  },
  {
    title: 'Nướng BBQ',
    category: 'food',
    amount: 1_250_000,
    payer: 0,
    day: 1,
    mode: 'shares',
    values: [2, 2, 1, 2, 1, 1],
  },
  {
    title: 'Dâu tây, mứt mang về',
    category: 'shopping',
    amount: 540_000,
    payer: 2,
    day: 2,
    mode: 'shares',
    values: [2, 1, 3, 0, 2, 1],
  },
]

/** Fills a new group through the same methods the app uses. The bank accounts are made up. */
export function createSample(groups: Groups, today = new Date()): Group {
  const { token, members } = groups.create({ name: 'Đà Lạt 3 ngày 2 đêm', members: PEOPLE }, true)
  const id = (index: number) => members[index]?.id ?? ''
  const day = (offset: number) => new Date(today.getTime() - (3 - offset) * 86_400_000).toISOString().slice(0, 10)

  const banks = ['970436', '970422', '970407', '970432'] as const
  banks.forEach((bin, index) => {
    const bank = { bin, accountNo: `000000000${index + 1}`, accountName: 'TAI KHOAN MAU' }
    groups.updateMember(token, id(index), { actorId: id(index), bank })
  })
  for (const { payer, day: offset, values, ...expense } of TRIP) {
    const shares = values.flatMap((value, index) => (value ? [{ memberId: id(index), value }] : []))
    groups.addExpense(token, {
      ...expense,
      id: randomUUID(),
      actorId: id(payer),
      payerId: id(payer),
      spentOn: day(offset),
      shares,
    })
  }
  return groups.get(token)
}
