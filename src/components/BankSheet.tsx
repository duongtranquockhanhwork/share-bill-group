'use client'

import { type FormEvent, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { BANKS } from '@/core/banks'
import type { Member } from '@/core/model'
import { isAccountNo } from '@/core/vietqr'
import type { MemberPatch } from '@/server/schemas'
import type { GroupContext } from './GroupScreen'
import { Button, Field, Sheet } from './ui'

export function BankSheet({ member, change, onClose }: GroupContext & { member: Member; onClose: () => void }) {
  const t = useMessages()
  const [bin, setBin] = useState(member.bankBin ?? '')
  const [accountNo, setAccountNo] = useState(member.accountNo ?? '')
  const [accountName, setAccountName] = useState(member.accountName ?? '')
  const [busy, setBusy] = useState(false)
  const compact = accountNo.replace(/\s+/g, '')

  async function save(bank: MemberPatch['bank']) {
    setBusy(true)
    if (await change((api, actorId) => api.updateMember(member.id, { actorId, bank }))) onClose()
    else setBusy(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const bank = BANKS.find(([code]) => code === bin)
    if (bank && isAccountNo(compact)) void save({ bin: bank[0], accountNo: compact, accountName })
  }

  return (
    <Sheet title={`${t.accountNo}: ${member.name}`} onClose={onClose}>
      <form className="sheet-body" onSubmit={submit}>
        <Field label={t.bank}>
          <select value={bin} onChange={(event) => setBin(event.target.value)} required>
            <option value="">{t.chooseBank}</option>
            {BANKS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t.accountNo} error={compact && !isAccountNo(compact) ? t.accountBad : null}>
          <input
            value={accountNo}
            onChange={(event) => setAccountNo(event.target.value)}
            required
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <Field label={t.accountName}>
          <input
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
            maxLength={60}
            autoComplete="off"
          />
        </Field>
        <p className="fine">{t.noBankHint}</p>
        <footer className="sheet-foot">
          {member.bankBin && (
            <Button kind="quiet" disabled={busy} onClick={() => save(null)}>
              {t.removeBank}
            </Button>
          )}
          <Button type="submit" kind="main" disabled={busy}>
            {t.save}
          </Button>
        </footer>
      </form>
    </Sheet>
  )
}
