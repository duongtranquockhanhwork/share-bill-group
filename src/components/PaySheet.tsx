'use client'

import { Check, Download, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { canShareImages, qrImage, saveImage, shareImage } from '@/client/qr-image'
import { today } from '@/client/today'
import { bankName } from '@/core/banks'
import type { Member } from '@/core/model'
import { formatVnd } from '@/core/money'
import type { Transfer } from '@/core/settle'
import { transferMessage, vietQr } from '@/core/vietqr'
import type { SheetContext } from './GroupScreen'
import { Qr } from './Qr'
import { Button, CopyButton, Sheet } from './ui'

interface Props extends SheetContext {
  transfer: Transfer
  /** True for a transfer from the settlement plan, false for one the person entered. */
  planned: boolean
  /** The plan no longer contains this transfer, because someone changed the group while the sheet was open. */
  outdated: boolean
  onClose: () => void
  onAddBank: (member: Member) => void
  onOther: () => void
  onPaid: (paymentId: string) => void
}

export function PaySheet(props: Props) {
  const { group, me, memberOf, change, problem, transfer, planned, outdated } = props
  const { onClose, onAddBank, onOther, onPaid } = props
  const t = useMessages()
  const [paymentId] = useState(() => newId())
  const [busy, setBusy] = useState(false)
  // Known only in the browser, and this sheet never appears in server-rendered HTML.
  const [canShare] = useState(canShareImages)
  const from = memberOf(transfer.fromId)
  const to = memberOf(transfer.toId)
  const { bankBin, accountNo, accountName } = to
  const amount = formatVnd(transfer.amount)
  const message = transferMessage(`${from.name} trả ${group.name}`)
  const code = bankBin && accountNo ? vietQr({ bankBin, accountNo, amount: transfer.amount, message }) : null
  const bank = bankName(bankBin ?? '') ?? ''
  const title =
    to.id === me?.id ? t.payMe(from.name) : from.id === me?.id ? t.payTo(to.name) : t.payBetween(from.name, to.name)

  // Drawn before the button is pressed: a share sheet may only open right after a tap, with no waiting in between.
  const [picture, setPicture] = useState<File | null>(null)
  const details = `${bank} ${accountNo ?? ''}`
  useEffect(() => {
    if (!code) return
    let stopped = false
    void qrImage(code, [`${to.name}: ${amount}`, details, message], `vietqr-${transfer.amount}.png`).then((file) => {
      if (!stopped) setPicture(file)
    })
    return () => {
      stopped = true
    }
  }, [code, to.name, amount, details, message, transfer.amount])

  async function markPaid() {
    setBusy(true)
    const body = { id: paymentId, fromId: from.id, toId: to.id, amount: transfer.amount, paidOn: today(), planned }
    if (await change((api, actorId) => api.addPayment({ ...body, actorId }))) onPaid(paymentId)
    else setBusy(false)
  }

  const rows = [
    { label: t.bank, value: bank },
    { label: t.accountNo, value: accountNo ?? '', copy: accountNo },
    { label: t.accountName, value: accountName ?? '' },
    { label: t.message, value: message, copy: message },
  ].filter((row) => row.value)

  return (
    <Sheet title={title} onClose={onClose} problem={problem}>
      <div className="sheet-body pay">
        {outdated && !busy && (
          <p className="pay-outdated" role="alert">
            {t.planChanged}
          </p>
        )}
        <div className="pay-amount">
          <p>
            {amount}
            <CopyButton text={String(transfer.amount)} label={t.copy(t.amount.toLowerCase())} />
          </p>
          {me && (
            <button type="button" className="link" onClick={onOther}>
              {t.changeAmount}
            </button>
          )}
        </div>
        {code ? (
          <>
            <Qr text={code} label={t.qrLabel(amount, to.name)} />
            {group.sample && <p className="pay-sample">{t.sampleBanner}</p>}
            <dl>
              {rows.map(({ label, value, copy }) => (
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
            {me && <Button onClick={() => onAddBank(to)}>{t.addBank}</Button>}
          </div>
        )}
        {(code || me) && (
          <footer className="sheet-foot">
            {code && (
              <Button disabled={!picture} onClick={() => picture && (canShare ? shareImage : saveImage)(picture)}>
                {canShare ? <Share2 size={18} /> : <Download size={18} />}
                {canShare ? t.sendQr : t.saveQr}
              </Button>
            )}
            {me && (
              <Button kind="main" disabled={busy || outdated} onClick={markPaid}>
                <Check size={18} />
                {to.id === me.id ? t.markReceived : t.markPaid}
              </Button>
            )}
          </footer>
        )}
      </div>
    </Sheet>
  )
}
