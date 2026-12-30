'use client'

import { type FormEvent, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { formatNumber, formatVnd } from '@/core/money'
import { parseAmount } from '@/core/parse-amount'
import type { Transfer } from '@/core/settle'
import { AmountInput } from './AmountInput'
import type { GroupContext } from './GroupScreen'
import { Button, Field, Sheet } from './ui'

interface Props extends GroupContext {
  balance: ReadonlyMap<string, number>
  /** Where to start, when the person came here to change the amount of a planned transfer. */
  start?: Transfer
  onClose: () => void
  onNext: (transfer: Transfer) => void
}

/** Any transfer, not only the planned ones: part of a debt, cash, or money for someone else. */
export function TransferSheet({ group, me, memberOf, balance, start, onClose, onNext }: Props) {
  const t = useMessages()
  const balanceOf = (id: string) => balance.get(id) ?? 0
  const byBalance = [...group.members].sort((a, b) => balanceOf(a.id) - balanceOf(b.id))
  const [chosenFrom, setFromId] = useState(() => {
    if (start) return start.fromId
    return (me && balanceOf(me.id) < 0 ? me : byBalance[0])?.id ?? ''
  })
  const [chosenTo, setToId] = useState(() => {
    if (start) return start.toId
    return (me && balanceOf(me.id) > 0 ? me : byBalance.at(-1))?.id ?? ''
  })
  // Someone else may remove a person who was chosen here.
  const existing = (id: string) => group.members.find((member) => member.id === id)?.id ?? ''
  const [fromId, toId] = [existing(chosenFrom), existing(chosenTo)]
  const [amountText, setAmountText] = useState(start ? formatNumber(start.amount) : '')
  const amount = parseAmount(amountText)
  const same = fromId === toId
  const ready = amount !== null && !same && fromId !== '' && toId !== ''
  // The most that makes sense: it clears the sender's debt or fills what the receiver is owed.
  const useful = Math.min(-balanceOf(fromId), balanceOf(toId))

  function submit(event: FormEvent) {
    event.preventDefault()
    if (ready) onNext({ fromId, toId, amount })
  }

  const people = group.members.map((member) => (
    <option key={member.id} value={member.id}>
      {member.id === me?.id ? `${member.name} (${t.you})` : member.name}
    </option>
  ))

  return (
    <Sheet title={t.otherTransfer} onClose={onClose}>
      <form className="sheet-body" onSubmit={submit}>
        <p className="fine">{t.otherTransferHint}</p>
        <div className="two">
          <Field label={t.sender}>
            <select value={fromId} onChange={(event) => setFromId(event.target.value)}>
              {fromId === '' && <option value="" />}
              {people}
            </select>
          </Field>
          <Field label={t.receiver}>
            <select value={toId} onChange={(event) => setToId(event.target.value)}>
              {toId === '' && <option value="" />}
              {people}
            </select>
          </Field>
        </div>
        {same && (
          <p className="form-error" role="alert">
            {t.samePerson}
          </p>
        )}
        <AmountInput text={amountText} onText={setAmountText} autoFocus />
        {!same && useful > 0 && amount !== useful && (
          <div className="suggest">
            <button type="button" className="chip" onClick={() => setAmountText(formatNumber(useful))}>
              {formatVnd(useful)}
            </button>
            <span className="fine">{t.suggested(memberOf(fromId).name, memberOf(toId).name)}</span>
          </div>
        )}
        <footer className="sheet-foot">
          <Button type="submit" kind="main" disabled={!ready}>
            {t.next}
          </Button>
        </footer>
      </form>
    </Sheet>
  )
}
