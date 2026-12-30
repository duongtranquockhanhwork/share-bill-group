import { balances } from '@/core/balances'
import type { Group } from '@/core/model'
import { sum } from '@/core/money'
import type { Settlement } from '@/core/settle'
import { type Sheet, xlsxParts } from '@/core/xlsx'
import type { Messages } from '@/i18n'
import { saveFile } from './qr-image'

/** One sheet with every expense and what each person owes for it, and one with the transfers. */
export function groupSheets(group: Group, plan: Settlement, t: Messages): Sheet[] {
  const { members, expenses, payments } = group
  const name = (id: string) => members.find((member) => member.id === id)?.name ?? ''
  const balance = balances(
    members.map((member) => member.id),
    expenses,
    payments,
  )
  const total = (label: string, all: number | null, of: (memberId: string) => number) => [
    null,
    label,
    null,
    null,
    all,
    ...members.map((member) => of(member.id)),
  ]
  const owed = (memberId: string) =>
    sum(expenses.map((expense) => expense.shares.find((share) => share.memberId === memberId)?.owed ?? 0))
  const paid = (memberId: string) =>
    sum(expenses.filter((expense) => expense.payerId === memberId).map((expense) => expense.amount))
  const moved = (end: 'fromId' | 'toId') => (memberId: string) =>
    sum(payments.filter((payment) => payment[end] === memberId).map((payment) => payment.amount))
  const spent = sum(expenses.map((expense) => expense.amount))

  return [
    {
      name: t.sheetExpenses,
      head: [t.date, t.fields.title, t.category, t.payer, t.amount, ...members.map((member) => member.name)],
      rows: expenses
        .toReversed()
        .map((expense) => [
          { day: expense.spentOn },
          expense.title,
          t.categories[expense.category],
          name(expense.payerId),
          expense.amount,
          ...members.map((member) => expense.shares.find((share) => share.memberId === member.id)?.owed ?? null),
        ]),
      foot: [
        total(t.spent, spent, owed),
        total(t.paid, spent, paid),
        ...(payments.length ? [total(t.sent, null, moved('fromId')), total(t.received, null, moved('toId'))] : []),
        total(t.difference, null, (memberId) => balance.get(memberId) ?? 0),
      ],
    },
    {
      name: t.sheetTransfers,
      head: [t.date, t.sender, t.receiver, t.amount, t.status],
      rows: [
        ...payments
          .toReversed()
          .map(({ paidOn, fromId, toId, amount }) => [{ day: paidOn }, name(fromId), name(toId), amount, t.sent]),
        ...plan.transfers.map(({ fromId, toId, amount }) => [null, name(fromId), name(toId), amount, t.notSent]),
      ],
    },
  ]
}

export async function downloadExcel(group: Group, plan: Settlement, t: Messages): Promise<void> {
  // Most visits never need this, so it is only downloaded on demand.
  const { strToU8, zipSync } = await import('fflate')
  const parts = Object.entries(xlsxParts(groupSheets(group, plan, t)))
  const zip = zipSync(Object.fromEntries(parts.map(([path, xml]) => [path, strToU8(xml)])))
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  // These characters are not allowed in file names on Windows.
  saveFile(new Blob([zip], { type }), `${group.name.replace(/[\\/:*?"<>|]/g, ' ').trim()}.xlsx`)
}
