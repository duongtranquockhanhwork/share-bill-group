'use client'

import { type FormEvent, useState } from 'react'
import { rememberGroup } from '@/client/device'
import { useMessages } from '@/client/i18n'
import { BANKS } from '@/core/banks'
import { MAX_NAME, type Member } from '@/core/model'
import { formatVnd } from '@/core/money'
import { isAccountNo } from '@/core/vietqr'
import type { MemberPatch } from '@/server/schemas'
import type { SheetContext } from './GroupScreen'
import { Button, Field, Sheet } from './ui'

interface Props extends SheetContext {
  member: Member
  balance: number
  onClose: () => void
}

/** One person's name and bank account, and their place in the group. */
export function MemberSheet({ group, me, member, balance, change, problem, onClose }: Props) {
  const t = useMessages()
  const [name, setName] = useState(member.name)
  const [bin, setBin] = useState(member.bankBin ?? '')
  const [accountNo, setAccountNo] = useState(member.accountNo ?? '')
  const [accountName, setAccountName] = useState(member.accountName ?? '')
  const [busy, setBusy] = useState(false)
  const compact = accountNo.replace(/\s+/g, '')
  const isMe = member.id === me?.id

  const bank = BANKS.find(([code]) => code === bin)
  const unsaved =
    name.trim() !== member.name ||
    bin !== (member.bankBin ?? '') ||
    (bin !== '' && (compact !== (member.accountNo ?? '') || accountName.trim() !== (member.accountName ?? '')))

  async function run(work: Parameters<typeof change>[0]) {
    setBusy(true)
    if (await change(work)) onClose()
    else setBusy(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (bank && !isAccountNo(compact)) return
    const patch: MemberPatch['bank'] = bank ? { bin: bank[0], accountNo: compact, accountName } : null
    void run((api, actorId) => api.updateMember(member.id, { actorId, name, bank: patch }))
  }

  return (
    <Sheet title={t.editMember(member.name)} onClose={onClose} unsaved={unsaved} problem={problem}>
      <form className="sheet-body" onSubmit={submit}>
        <Field label={t.memberName}>
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={MAX_NAME} />
        </Field>
        <Field label={t.bank} hint={t.noBankHint}>
          {/* Someone sent here from a QR code came for the bank account. */}
          <select
            value={bin}
            onChange={(event) => setBin(event.target.value)}
            data-autofocus={!member.bankBin || undefined}
          >
            <option value="">{t.noBankYet}</option>
            {BANKS.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        {bin && (
          <>
            <Field label={t.accountNo} error={compact && !isAccountNo(compact) ? t.accountBad : null}>
              <input
                value={accountNo}
                onChange={(event) => setAccountNo(event.target.value)}
                required
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </Field>
            <Field label={t.accountName}>
              <input
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                maxLength={60}
                autoComplete="off"
                autoCapitalize="characters"
              />
            </Field>
          </>
        )}
        {!isMe && (
          <div className="member-place">
            <Button
              onClick={() => {
                rememberGroup(group.token, { name: group.name, me: member.id })
                onClose()
              }}
            >
              {t.thisIsMe}
            </Button>
            <Button
              disabled={busy || balance !== 0}
              onClick={() => run((api, actorId) => api.removeMember(member.id, actorId))}
            >
              {t.removeFromGroup}
            </Button>
            <p className="fine">
              {balance < 0
                ? t.stillOwes(member.name, formatVnd(-balance))
                : balance > 0
                  ? t.stillOwed(member.name, formatVnd(balance))
                  : t.keepsName(member.name)}
            </p>
          </div>
        )}
        <footer className="sheet-foot">
          <Button type="submit" kind="main" disabled={busy || !unsaved}>
            {t.save}
          </Button>
        </footer>
      </form>
    </Sheet>
  )
}
