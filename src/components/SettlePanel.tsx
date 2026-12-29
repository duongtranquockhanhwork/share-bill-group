import { ArrowRight, QrCode, X } from 'lucide-react'
import { useDay, useMessages } from '@/client/i18n'
import type { Payment } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import type { Settlement, Transfer } from '@/core/settle'
import type { GroupContext } from './GroupScreen'
import { Avatar, Button, IconButton } from './ui'

interface Props extends GroupContext {
  balance: ReadonlyMap<string, number>
  plan: Settlement
  onPay: (transfer: Transfer) => void
  onRemove: (payment: Payment, label: string) => void
}

export function SettlePanel({ group, me, memberOf, balance, plan, onPay, onRemove }: Props) {
  const t = useMessages()
  const day = useDay()
  const { transfers, optimal } = plan
  const largest = Math.max(1, ...[...balance.values()].map(Math.abs))
  const names = (item: { fromId: string; toId: string }) =>
    `${memberOf(item.fromId).name} → ${memberOf(item.toId).name}`

  return (
    <>
      <section className="block">
        <h2>{transfers.length ? t.whoPaysWhom : t.allEven}</h2>
        <p className="fine">
          {transfers.length === 0
            ? t.allEvenHint
            : optimal
              ? t.planOptimal(transfers.length)
              : t.planGreedy(transfers.length)}
        </p>
        <ul className="transfers">
          {transfers.map((transfer) => {
            const from = memberOf(transfer.fromId)
            const to = memberOf(transfer.toId)
            const isMine = from.id === me.id || to.id === me.id
            return (
              <li key={`${from.id}-${to.id}`} className={isMine ? 'is-mine' : ''}>
                <span className="transfer-who">
                  <Avatar name={from.name} color={from.color} />
                  {from.name}
                  <ArrowRight size={16} aria-label="→" />
                  <Avatar name={to.name} color={to.color} />
                  {to.name}
                </span>
                <strong>{formatVnd(transfer.amount)}</strong>
                <Button
                  kind={from.id === me.id ? 'main' : 'plain'}
                  aria-label={`${t.payQr}: ${names(transfer)}`}
                  onClick={() => onPay(transfer)}
                >
                  <QrCode size={18} />
                  {t.payQr}
                </Button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="block">
        <h2>{t.everyone}</h2>
        <ul className="people">
          {group.members.map((member) => {
            const amount = balance.get(member.id) ?? 0
            const paid = sum(
              group.expenses.filter((expense) => expense.payerId === member.id).map((expense) => expense.amount),
            )
            const spent = sum(
              group.expenses.map((expense) => expense.shares.find((share) => share.memberId === member.id)?.owed ?? 0),
            )
            const sign = amount > 0 ? 'is-plus' : amount < 0 ? 'is-minus' : ''
            return (
              <li key={member.id} className={sign}>
                <span className="people-name">{member.name}</span>
                <strong>
                  {amount > 0 ? '+' : amount < 0 ? '−' : ''}
                  {formatVnd(Math.abs(amount))}
                </strong>
                <span className="people-bar" aria-hidden>
                  <i style={{ width: `${(50 * Math.abs(amount)) / largest}%` }} />
                </span>
                <span className="people-detail">
                  {t.paid} {formatVnd(paid)}, {t.spent.toLowerCase()} {formatVnd(spent)}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      {group.payments.length > 0 && (
        <section className="block">
          <h2>{t.paymentsMade}</h2>
          <ul className="payments">
            {group.payments.map((payment) => (
              <li key={payment.id} data-item={payment.id}>
                <span>
                  {names(payment)}
                  <small>{day(payment.paidOn)}</small>
                </span>
                <strong>{formatVnd(payment.amount)}</strong>
                <IconButton label={`${t.remove}: ${names(payment)}`} onClick={() => onRemove(payment, names(payment))}>
                  <X size={18} />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
