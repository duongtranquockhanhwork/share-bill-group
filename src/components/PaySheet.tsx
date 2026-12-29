'use client'

import { Check, Download } from 'lucide-react'
import { useState } from 'react'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { today } from '@/client/today'
import { bankName } from '@/core/banks'
import type { Member } from '@/core/model'
import { formatVnd } from '@/core/money'
import type { Transfer } from '@/core/settle'
import { transferMessage, vietQr } from '@/core/vietqr'
import type { GroupContext } from './GroupScreen'
import { Qr, saveQrImage } from './Qr'
import { Button, CopyButton, Sheet } from './ui'

interface Props extends GroupContext {
  transfer: Transfer
  onClose: () => void
  onAddBank: (member: Member) => void
  onPaid: () => void
}

export function PaySheet({ group, memberOf, change, transfer, onClose, onAddBank, onPaid }: Props) {
  const t = useMessages()
  const [paymentId] = useState(() => newId())
  const [busy, setBusy] = useState(false)
  const from = memberOf(transfer.fromId)
  const to = memberOf(transfer.toId)
  const { bankBin, accountNo, accountName } = to
  const amount = formatVnd(transfer.amount)
  const message = transferMessage(`${from.name} trả ${group.name}`)
  const code = bankBin && accountNo ? vietQr({ bankBin, accountNo, amount: transfer.amount, message }) : null
  const bank = bankName(bankBin ?? '') ?? ''

  async function markPaid() {
    setBusy(true)
    const body = { id: paymentId, fromId: from.id, toId: to.id, amount: transfer.amount, paidOn: today() }
    if (await change((api, actorId) => api.addPayment({ ...body, actorId }))) onPaid()
    else setBusy(false)
  }

  const details = [
    { label: t.bank, value: bank },
    { label: t.accountNo, value: accountNo ?? '', copy: accountNo },
    { label: t.accountName, value: accountName ?? '' },
    { label: t.message, value: message, copy: message },
  ].filter((detail) => detail.value)

  return (
    <Sheet title={t.payTo(to.name)} onClose={onClose}>
      <div className="sheet-body pay">
        <p className="pay-amount">
          {amount}
          <CopyButton text={String(transfer.amount)} label={t.copy(t.amount.toLowerCase())} />
        </p>
        {code ? (
          <>
            <Qr text={code} label={t.qrLabel(amount, to.name)} />
            {group.sample && <p className="pay-sample">{t.sampleBanner}</p>}
            <dl>
              {details.map(({ label, value, copy }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value}
                    {copy && <CopyButton text={copy} label={t.copy(label.toLowerCase())} />}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="fine">{t.qrNote}</p>
          </>
        ) : (
          <div className="empty">
            <p>{t.noBank(to.name)}</p>
            <p className="fine">{t.noBankHint}</p>
            <Button onClick={() => onAddBank(to)}>{t.addBank}</Button>
          </div>
        )}
        <footer className="sheet-foot">
          {code && (
            <Button
              onClick={() =>
                saveQrImage(
                  code,
                  [`${to.name}: ${amount}`, `${bank} ${accountNo}`, message],
                  `vietqr-${transfer.amount}.png`,
                )
              }
            >
              <Download size={18} />
              {t.saveQr}
            </Button>
          )}
          <Button kind="main" disabled={busy} onClick={markPaid}>
            <Check size={18} />
            {t.markPaid}
          </Button>
        </footer>
      </div>
    </Sheet>
  )
}
