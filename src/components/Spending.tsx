import { useMessages } from '@/client/i18n'
import { CATEGORIES, type Category, type Expense } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import { apportion } from '@/core/split'
import { CATEGORY_ICONS } from './category-icons'

interface Props {
  expenses: Expense[]
  picked: Category | null
  onPick: (category: Category | null) => void
}

/** Spending by category, largest first. Pressing a row shows only those expenses, pressing it again shows all. */
export function Spending({ expenses, picked, onPick }: Props) {
  const t = useMessages()
  const rows = CATEGORIES.map((category) => ({
    category,
    amount: sum(expenses.filter((expense) => expense.category === category).map((expense) => expense.amount)),
  }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const largest = rows[0]?.amount ?? 1
  // The same rounding as for money, so the percentages always add up to 100.
  const percent = apportion(
    100,
    rows.map((row) => row.amount),
  )

  return (
    <ul className="spending">
      {rows.map(({ category, amount }, index) => {
        const Icon = CATEGORY_ICONS[category]
        const active = picked === category
        return (
          <li key={category}>
            <button type="button" aria-pressed={active} onClick={() => onPick(active ? null : category)}>
              <Icon size={18} aria-hidden />
              <span>{t.categories[category]}</span>
              <span className="spending-amount">{formatVnd(amount)}</span>
              <span className="spending-percent">{percent[index]}%</span>
              <span className="spending-bar" aria-hidden>
                <i style={{ width: `${(100 * amount) / largest}%` }} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
