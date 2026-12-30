import { useMessages } from '@/client/i18n'
import type { Group, Member } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import type { Settlement, Transfer } from '@/core/settle'
import { RollingAmount } from '@/effects/RollingAmount'
import { Button } from './ui'

interface Props {
  group: Group
  me: Member
  balance: number
  plan: Settlement
  onPay: (transfer: Transfer) => void
  onSeePlan: () => void
  onAddBank: () => void
}

/** The reader's own position, and the one step that makes sense for them next. */
export function MineCard({ group, me, balance, plan, onPay, onSeePlan, onAddBank }: Props) {
  const t = useMessages()
  const part = sum(group.expenses.map((expense) => expense.shares.find((share) => share.memberId === me.id)?.owed ?? 0))
  const [mine, ...more] = plan.transfers.filter((transfer) => transfer.fromId === me.id)
  const payee = mine && group.members.find((member) => member.id === mine.toId)

  return (
    <section className={`mine ${balance > 0 ? 'is-plus' : balance < 0 ? 'is-minus' : ''}`}>
      {balance === 0 ? (
        <p className="mine-even">{t.youEven}</p>
      ) : (
        <p>
          {balance > 0 ? t.youGet : t.youOwe}
          <strong>
            <RollingAmount value={Math.abs(balance)} />
          </strong>
        </p>
      )}
      <p className="fine">{t.yourPart(formatVnd(part))}</p>
      {mine && payee && more.length === 0 && (
        <Button kind="main" onClick={() => onPay(mine)}>
          {t.payNow(payee.name)}
        </Button>
      )}
      {more.length > 0 && (
        <Button kind="main" onClick={onSeePlan}>
          {t.seeWhoToPay}
        </Button>
      )}
      {balance > 0 && (
        <Button onClick={me.accountNo ? onSeePlan : onAddBank}>{me.accountNo ? t.seeWhoPays : t.addMyBank}</Button>
      )}
    </section>
  )
}
