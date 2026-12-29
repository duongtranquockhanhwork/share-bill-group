import type { Share } from './split.ts'

export interface LedgerExpense {
  payerId: string
  amount: number
  shares: Share[]
}

export interface LedgerPayment {
  fromId: string
  toId: string
  amount: number
}

/**
 * Positive: the group owes this person. Negative: this person owes the group.
 * Every expense and payment adds and subtracts the same total, so the balances always sum to zero.
 */
export function balances(
  memberIds: string[],
  expenses: LedgerExpense[],
  payments: LedgerPayment[],
): Map<string, number> {
  const result = new Map(memberIds.map((id) => [id, 0]))
  const add = (id: string, amount: number) => {
    const current = result.get(id)
    if (current === undefined) throw new Error(`Unknown member ${id}`)
    result.set(id, current + amount)
  }
  for (const expense of expenses) {
    add(expense.payerId, expense.amount)
    for (const share of expense.shares) add(share.memberId, -share.owed)
  }
  for (const payment of payments) {
    add(payment.fromId, payment.amount)
    add(payment.toId, -payment.amount)
  }
  return result
}
