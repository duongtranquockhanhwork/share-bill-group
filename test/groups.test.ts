import * as fc from 'fast-check'
import { beforeEach, describe, expect, test } from 'vitest'
import { balances } from '@/core/balances'
import type { Group } from '@/core/model'
import { sum } from '@/core/money'
import { type Db, openDb } from '@/server/db'
import { Groups } from '@/server/groups'
import type { NewExpense } from '@/server/schemas'

let db: Db
let groups: Groups
let group: Group
const uuid = () => crypto.randomUUID()

beforeEach(() => {
  db = openDb(':memory:')
  groups = new Groups(db)
  group = groups.create({ name: 'Đà Lạt', members: ['Khánh', 'Minh', 'Trang'] })
})

const id = (index: number) => group.members[index]?.id ?? ''

function dinner(change: Partial<NewExpense> = {}): NewExpense {
  return {
    id: uuid(),
    actorId: id(0),
    title: 'Lẩu gà lá é',
    category: 'food',
    amount: 100_000,
    payerId: id(0),
    mode: 'equal',
    spentOn: '2026-12-20',
    shares: group.members.map((member) => ({ memberId: member.id, value: 1 })),
    ...change,
  }
}

function balanceOf(state: Group): Map<string, number> {
  return balances(
    state.members.map((member) => member.id),
    state.expenses,
    state.payments,
  )
}

describe('groups', () => {
  test('sending the same new expense twice adds it once', () => {
    const body = dinner()
    const first = groups.addExpense(group.token, body)
    const second = groups.addExpense(group.token, body)
    expect(second.expenses).toHaveLength(1)
    expect(second.revision).toBe(first.revision)
  })

  test('refuses an edit that started from an old version', () => {
    const body = dinner()
    groups.addExpense(group.token, body)
    groups.editExpense(group.token, body.id, { ...body, amount: 120_000, version: 1 })
    expect(() => groups.editExpense(group.token, body.id, { ...body, amount: 90_000, version: 1 })).toThrow('conflict')
    expect(groups.get(group.token).expenses[0]?.amount).toBe(120_000)
  })

  test('records what an edit changed', () => {
    const body = dinner()
    groups.addExpense(group.token, body)
    const edited = groups.editExpense(group.token, body.id, { ...body, title: 'Lẩu bò', payerId: id(1), version: 1 })
    expect(edited.history[0]).toMatchObject({
      kind: 'expense.edited',
      actor: 'Khánh',
      changes: [
        { field: 'title', before: 'Lẩu gà lá é', after: 'Lẩu bò' },
        { field: 'payer', before: 'Khánh', after: 'Minh' },
      ],
    })
  })

  test('restores a deleted expense with the same amounts', () => {
    const body = dinner()
    const added = groups.addExpense(group.token, body)
    const deleted = groups.setDeleted(group.token, 'expense', body.id, id(1), true)
    expect(deleted.expenses).toHaveLength(0)
    expect(deleted.deletedIds).toEqual([body.id])
    const restored = groups.setDeleted(group.token, 'expense', body.id, id(1), false)
    expect(restored.expenses).toEqual(added.expenses)
    expect(restored.history.map((event) => event.kind).slice(0, 2)).toEqual(['expense.restored', 'expense.deleted'])
  })

  test('leaves nothing behind when a change fails halfway', () => {
    const body = dinner({ mode: 'exact' })
    expect(() => groups.addExpense(group.token, body)).toThrow('bad-split')
    expect(groups.get(group.token)).toEqual(group)
  })

  test('keeps groups apart', () => {
    const other = groups.create({ name: 'Khác', members: ['An'] })
    const stranger = other.members[0]?.id ?? ''
    expect(() => groups.addExpense(group.token, dinner({ payerId: stranger }))).toThrow('invalid')
    expect(() => groups.addExpense(group.token, dinner({ actorId: stranger }))).toThrow('invalid')
    const body = dinner()
    groups.addExpense(group.token, body)
    expect(() => groups.setDeleted(other.token, 'expense', body.id, stranger, true)).toThrow('not-found')
    expect(() => groups.get('no-such-link')).toThrow('not-found')
  })

  test('lets a member leave only before they appear in any expense', () => {
    groups.addExpense(
      group.token,
      dinner({
        shares: [
          { memberId: id(0), value: 1 },
          { memberId: id(1), value: 1 },
        ],
      }),
    )
    expect(groups.removeMember(group.token, id(2), id(0)).members).toHaveLength(2)
    expect(() => groups.removeMember(group.token, id(1), id(0))).toThrow('member-in-use')
  })

  test('refuses a second member with the same name', () => {
    expect(() => groups.addMember(group.token, { id: uuid(), name: 'khánh' })).toThrow('name-taken')
  })

  test('logs that bank details changed without copying the number into the history', () => {
    const bank = { bin: '970436' as const, accountNo: '0000000001', accountName: 'TAI KHOAN MAU' }
    const changed = groups.updateMember(group.token, id(0), { actorId: id(1), bank })
    expect(changed.history[0]).toMatchObject({ kind: 'member.bank', actor: 'Minh', label: 'Khánh' })
    expect(JSON.stringify(changed.history)).not.toContain('0000000001')
  })

  test('the database itself refuses to rewrite history', () => {
    expect(() => db.exec("UPDATE events SET actor = 'x'")).toThrow('append-only')
    expect(() => db.exec('DELETE FROM events')).toThrow('append-only')
  })
})

test('after any mix of changes, shares match amounts, balances sum to zero and every change is logged', async () => {
  const who = fc.nat({ max: 2 })
  const step = fc.oneof(
    fc.record({
      do: fc.constant('add' as const),
      amount: fc.integer({ min: 1, max: 5e6 }),
      payer: who,
      parts: fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 3, maxLength: 3 }),
    }),
    fc.record({
      do: fc.constant('edit' as const),
      pick: fc.nat(),
      amount: fc.integer({ min: 1, max: 5e6 }),
      payer: who,
    }),
    fc.record({ do: fc.constantFrom('delete' as const, 'restore' as const), pick: fc.nat() }),
    fc.record({
      do: fc.constant('pay' as const),
      from: who,
      step: fc.integer({ min: 1, max: 2 }),
      amount: fc.integer({ min: 1, max: 5e6 }),
    }),
  )
  await fc.assert(
    fc.property(fc.array(step, { maxLength: 25 }), (steps) => {
      group = groups.create({ name: 'Nhóm', members: ['A', 'B', 'C'] })
      let state = group
      const bodies: NewExpense[] = []
      for (const action of steps) {
        const before = state
        if (action.do === 'add') {
          const shares = action.parts.flatMap((value, index) => (value ? [{ memberId: id(index), value }] : []))
          if (shares.length === 0) continue
          const body = dinner({ mode: 'shares', amount: action.amount, payerId: id(action.payer), shares })
          bodies.push(body)
          state = groups.addExpense(group.token, body)
        } else if (action.do === 'pay') {
          state = groups.addPayment(group.token, {
            id: uuid(),
            actorId: id(0),
            fromId: id(action.from),
            toId: id((action.from + action.step) % 3),
            amount: action.amount,
            paidOn: '2026-12-21',
          })
        } else {
          const body = bodies[action.pick % (bodies.length || 1)]
          if (!body) continue
          const current = state.expenses.find((expense) => expense.id === body.id)
          if (action.do !== 'edit')
            state = groups.setDeleted(group.token, 'expense', body.id, id(0), action.do === 'delete')
          else if (current)
            state = groups.editExpense(group.token, body.id, {
              ...body,
              amount: action.amount,
              payerId: id(action.payer),
              version: current.version,
            })
        }
        expect(state.revision - before.revision).toBe(state.history.length - before.history.length)
      }
      for (const expense of state.expenses) expect(sum(expense.shares.map((share) => share.owed))).toBe(expense.amount)
      expect(sum(balanceOf(state).values())).toBe(0)
      expect(groups.get(group.token)).toEqual(state)
    }),
  )
})
