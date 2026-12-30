import type { Group } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import type { Settlement } from '@/core/settle'
import type { Messages } from '@/i18n'

/** The result as plain text for a group chat, where nobody has to open anything to see what they owe. */
export function summaryText(group: Group, plan: Settlement, link: string, t: Messages): string {
  const name = (id: string) => group.members.find((member) => member.id === id)?.name ?? '?'
  const total = formatVnd(sum(group.expenses.map((expense) => expense.amount)))
  const transfers = plan.transfers.map(
    ({ fromId, toId, amount }) => `• ${name(fromId)} → ${name(toId)}: ${formatVnd(amount)}`,
  )
  return [
    group.name.toLocaleUpperCase('vi'),
    t.summaryTotal(total, group.members.length),
    '',
    ...(transfers.length ? [t.summaryPlan, ...transfers] : [`${t.allEven}.`]),
    '',
    t.summaryLink,
    link,
  ].join('\n')
}
