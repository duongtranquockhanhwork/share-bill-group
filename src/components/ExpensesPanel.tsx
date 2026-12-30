import { ChevronDown, ReceiptText, Search, X } from 'lucide-react'
import { useDay, useMessages } from '@/client/i18n'
import type { Category, Expense, Group, Member } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import { finds } from '@/core/text'
import { CATEGORY_ICONS } from './category-icons'
import { Rosette } from './Note'
import { Spending } from './Spending'
import { Button, IconButton } from './ui'

export interface Filter {
  text: string
  category: Category | null
}
export const NO_FILTER: Filter = { text: '', category: null }

/** A short list is quicker to read than to search. */
const SEARCH_FROM = 6

interface Props {
  group: Group
  me: Member | null
  memberOf: (id: string) => Member
  filter: Filter
  onFilter: (filter: Filter) => void
  onOpen: (expense: Expense) => void
}

export function ExpensesPanel({ group, me, memberOf, filter, onFilter, onOpen }: Props) {
  const t = useMessages()
  const day = useDay()
  if (group.expenses.length === 0) {
    return (
      <div className="empty">
        <span className="empty-art" aria-hidden>
          <Rosette />
          <ReceiptText size={34} strokeWidth={1.6} />
        </span>
        <p>{t.noExpenses}</p>
        <p className="fine">{t.noExpensesHint}</p>
      </div>
    )
  }

  const shown = group.expenses.filter(
    (expense) =>
      (!filter.category || expense.category === filter.category) &&
      finds(filter.text, `${expense.title} ${memberOf(expense.payerId).name}`),
  )
  const filtering = filter.text.trim() !== '' || filter.category !== null
  const total = (expenses: Expense[]) => formatVnd(sum(expenses.map((expense) => expense.amount)))

  return (
    <>
      {(filtering || group.expenses.length >= SEARCH_FROM) && (
        <div className="finder">
          <div className="search">
            <Search size={18} aria-hidden />
            <input
              type="search"
              aria-label={t.search}
              placeholder={t.searchHint}
              value={filter.text}
              onChange={(event) => onFilter({ ...filter, text: event.target.value })}
            />
            {filter.text && (
              <IconButton label={t.clearFilter} onClick={() => onFilter({ ...filter, text: '' })}>
                <X size={18} />
              </IconButton>
            )}
          </div>
          {/* Wide screens show the same list beside the panel, see GroupScreen. */}
          <details className="narrow-only">
            <summary>
              {t.whereItWent}
              <ChevronDown size={18} aria-hidden />
            </summary>
            <Spending
              expenses={group.expenses}
              picked={filter.category}
              onPick={(category) => onFilter({ ...filter, category })}
            />
          </details>
        </div>
      )}

      {filtering && (
        <p className="found" role="status">
          {shown.length ? t.found(shown.length, total(shown)) : t.notFound}
          <Button kind="quiet" onClick={() => onFilter(NO_FILTER)}>
            {t.clearFilter}
          </Button>
        </p>
      )}

      {[...Map.groupBy(shown, (expense) => expense.spentOn)].map(([date, expenses]) => (
        <section key={date} className="day">
          <h2>
            <span>{day(date)}</span>
            <span>{total(expenses)}</span>
          </h2>
          <ul>
            {expenses.map((expense) => {
              const Icon = CATEGORY_ICONS[expense.category]
              const mine = expense.shares.find((share) => share.memberId === me?.id)
              return (
                <li key={expense.id} data-item={expense.id}>
                  <button type="button" className="row" onClick={() => onOpen(expense)}>
                    <span className={`row-icon is-${expense.category}`}>
                      <Icon size={20} aria-hidden />
                    </span>
                    <span className="row-line">
                      <strong>{expense.title}</strong>
                      <strong>{formatVnd(expense.amount)}</strong>
                    </span>
                    <span className="row-line row-more">
                      <span>{expense.payerId === me?.id ? t.youPaid : t.paidBy(memberOf(expense.payerId).name)}</span>
                      {me && <span>{mine ? `${t.yourShare} ${formatVnd(mine.owed)}` : t.notInvolved}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
