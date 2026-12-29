import { useDay, useMessages } from '@/client/i18n'
import type { Expense, Group, Member } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import { CATEGORY_ICONS } from './category-icons'

interface Props {
  group: Group
  me: Member | null
  memberOf: (id: string) => Member
  onOpen: (expense: Expense) => void
}

export function ExpenseList({ group, me, memberOf, onOpen }: Props) {
  const t = useMessages()
  const day = useDay()
  if (group.expenses.length === 0) {
    return (
      <div className="empty">
        <p>{t.noExpenses}</p>
        <p className="fine">{t.noExpensesHint}</p>
      </div>
    )
  }
  return [...Map.groupBy(group.expenses, (expense) => expense.spentOn)].map(([date, expenses]) => (
    <section key={date} className="day">
      <h2>
        <span>{day(date)}</span>
        <span>{formatVnd(sum(expenses.map((expense) => expense.amount)))}</span>
      </h2>
      <ul>
        {expenses.map((expense) => {
          const Icon = CATEGORY_ICONS[expense.category]
          const mine = expense.shares.find((share) => share.memberId === me?.id)
          return (
            <li key={expense.id} data-item={expense.id}>
              <button type="button" className="row" disabled={!me} onClick={() => onOpen(expense)}>
                <span className="row-icon">
                  <Icon size={20} aria-hidden />
                </span>
                <span className="row-text">
                  <strong>{expense.title}</strong>
                  <span>{t.paidBy(memberOf(expense.payerId).name)}</span>
                </span>
                <span className="row-money">
                  <strong>{formatVnd(expense.amount)}</strong>
                  {me && <span>{mine ? `${t.yourShare} ${formatVnd(mine.owed)}` : t.notInvolved}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  ))
}
