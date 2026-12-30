import { ArrowRight, FileDown, Lock, LockOpen, Plus, QrCode, Send, X } from 'lucide-react'
import { copyText } from '@/client/clipboard'
import { downloadExcel } from '@/client/excel'
import { useDay, useMessages } from '@/client/i18n'
import { summaryText } from '@/client/summary'
import type { Payment } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import type { Settlement, Transfer } from '@/core/settle'
import type { GroupContext } from './GroupScreen'
import { Avatar, Button, IconButton } from './ui'

interface Props extends GroupContext {
  balance: ReadonlyMap<string, number>
  plan: Settlement
  onPay: (transfer: Transfer) => void
  onOther: () => void
  onRemove: (payment: Payment, label: string) => void
  notify: (text: string) => void
}

export function SettlePanel({ group, me, memberOf, change, balance, plan, onPay, onOther, onRemove, notify }: Props) {
  const t = useMessages()
  const day = useDay()
  const { optimal } = plan
  const isMine = (item: { fromId: string; toId: string }) => item.fromId === me?.id || item.toId === me?.id
  // The reader's own transfers come first. The rest keep their order.
  const transfers = [...plan.transfers].sort((a, b) => Number(isMine(b)) - Number(isMine(a)))
  const largest = Math.max(1, ...[...balance.values()].map(Math.abs))
  const names = (item: { fromId: string; toId: string }) =>
    `${memberOf(item.fromId).name} → ${memberOf(item.toId).name}`
  const paymentsOf = (id: string, end: 'fromId' | 'toId') =>
    sum(group.payments.filter((payment) => payment[end] === id).map((payment) => payment.amount))

  // Phones have a share sheet with the chat apps in it. On a computer, pasting is quicker.
  const canSend = 'share' in navigator && matchMedia('(pointer: coarse)').matches
  async function sendSummary() {
    const text = summaryText(group, plan, `${location.origin}/g/${group.token}`, t)
    if (canSend) navigator.share({ text }).catch(() => {})
    else if (await copyText(text)) notify(t.summaryCopied)
  }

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
        {transfers.length > 0 && (
          <ul className="transfers">
            {transfers.map((transfer) => {
              const from = memberOf(transfer.fromId)
              const to = memberOf(transfer.toId)
              return (
                <li key={`${from.id}-${to.id}`} className={isMine(transfer) ? 'is-mine' : ''}>
                  <span className="transfer-who">
                    <span>
                      <Avatar name={from.name} color={from.color} />
                      {from.name}
                    </span>
                    <span>
                      <ArrowRight size={16} aria-label="→" />
                      <Avatar name={to.name} color={to.color} />
                      {to.name}
                    </span>
                  </span>
                  <strong>{formatVnd(transfer.amount)}</strong>
                  <Button
                    kind={from.id === me?.id ? 'main' : 'plain'}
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
        )}
        {me && group.members.length > 1 && (
          <Button kind="quiet" className="after-list" onClick={onOther}>
            <Plus size={18} />
            {t.otherTransfer}
          </Button>
        )}
      </section>

      {group.payments.length > 0 && (
        <section className="block">
          <h2>{t.paymentsMade}</h2>
          <ul className="payments">
            {group.payments.map((payment) => (
              <li key={payment.id} data-item={payment.id}>
                <span>
                  {names(payment)}
                  <small>
                    <strong>{formatVnd(payment.amount)}</strong>, {day(payment.paidOn)}
                  </small>
                </span>
                {me && (
                  <IconButton
                    label={`${t.remove}: ${names(payment)}`}
                    onClick={() => onRemove(payment, names(payment))}
                  >
                    <X size={18} />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block">
        <h2>{t.everyone}</h2>
        <ul className="people">
          {group.members.map((member) => {
            const amount = balance.get(member.id) ?? 0
            const details = [
              [
                t.paid,
                sum(group.expenses.filter((expense) => expense.payerId === member.id).map((expense) => expense.amount)),
              ],
              [
                t.spent,
                sum(
                  group.expenses.map(
                    (expense) => expense.shares.find((share) => share.memberId === member.id)?.owed ?? 0,
                  ),
                ),
              ],
              [t.sent, paymentsOf(member.id, 'fromId')],
              [t.received, paymentsOf(member.id, 'toId')],
            ] as const
            // Someone who has left and is even has nothing to show.
            if (member.left && amount === 0) return null
            return (
              <li key={member.id} className={amount > 0 ? 'is-plus' : amount < 0 ? 'is-minus' : ''}>
                <span className="people-name">{member.name}</span>
                <strong>
                  {amount > 0 ? '+' : amount < 0 ? '−' : ''}
                  {formatVnd(Math.abs(amount))}
                </strong>
                <span className="people-bar" aria-hidden>
                  <i style={{ width: `${(50 * Math.abs(amount)) / largest}%` }} />
                </span>
                <span className="people-detail">
                  {details
                    .filter(([, value], index) => index < 2 || value > 0)
                    .map(([label, value]) => (
                      <span key={label}>
                        {label} {formatVnd(value)}
                      </span>
                    ))}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      {group.expenses.length > 0 && (
        <section className="block">
          <h2>{t.results}</h2>
          <p className="fine">{t.resultsHint}</p>
          <div className="actions">
            <Button onClick={sendSummary}>
              <Send size={18} />
              {canSend ? t.sendSummary : t.copySummary}
            </Button>
            <Button onClick={() => downloadExcel(group, plan, t)}>
              <FileDown size={18} />
              {t.downloadExcel}
            </Button>
          </div>
        </section>
      )}

      {me && group.expenses.length > 0 && (
        <section className="block">
          <h2>{group.closedAt ? t.closedTitle : t.closeBooks}</h2>
          <p className="fine">{group.closedAt ? t.closedHint : t.closeHint}</p>
          <div className="actions">
            <Button onClick={() => change((api, actorId) => api.update({ actorId, closed: !group.closedAt }))}>
              {group.closedAt ? <LockOpen size={18} /> : <Lock size={18} />}
              {group.closedAt ? t.reopen : t.closeBooks}
            </Button>
          </div>
        </section>
      )}
    </>
  )
}
