'use client'

import { type FormEvent, useState } from 'react'
import { rememberGroup } from '@/client/device'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { bankName } from '@/core/banks'
import type { Member } from '@/core/model'
import type { GroupContext } from './GroupScreen'
import { Avatar, Button, Field } from './ui'

export function MembersPanel({ group, me, change, onBank }: GroupContext & { onBank: (member: Member) => void }) {
  const t = useMessages()
  const [renaming, setRenaming] = useState<string | null>(null)
  const used = new Set([
    ...group.expenses.flatMap((expense) => [expense.payerId, ...expense.shares.map((share) => share.memberId)]),
    ...group.payments.flatMap((payment) => [payment.fromId, payment.toId]),
  ])

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (await change((api, actorId) => api.addMember({ id: newId(), name, actorId }))) form.reset()
  }

  async function rename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    if (await change((api, actorId) => api.updateMember(id, { actorId, name }))) setRenaming(null)
  }

  return (
    <section className="block">
      <ul className="members">
        {group.members.map((member) => (
          <li key={member.id}>
            <Avatar name={member.name} color={member.color} />
            {renaming === member.id ? (
              <form className="inline-form" onSubmit={(event) => rename(event, member.id)}>
                <Field label={t.memberName}>
                  <input name="name" defaultValue={member.name} required maxLength={40} />
                </Field>
                <Button type="submit" kind="main">
                  {t.save}
                </Button>
              </form>
            ) : (
              <>
                <span className="member-text">
                  <strong>
                    {member.name}
                    {member.id === me.id && ` (${t.you})`}
                  </strong>
                  <span>
                    {member.accountNo
                      ? `${bankName(member.bankBin ?? '')} …${member.accountNo.slice(-4)}`
                      : t.noBankYet}
                  </span>
                </span>
                <span className="member-actions">
                  <Button
                    kind="quiet"
                    aria-label={`${member.accountNo ? t.editBank : t.addBank}: ${member.name}`}
                    onClick={() => onBank(member)}
                  >
                    {member.accountNo ? t.editBank : t.addBank}
                  </Button>
                  <Button
                    kind="quiet"
                    aria-label={`${t.rename}: ${member.name}`}
                    onClick={() => setRenaming(member.id)}
                  >
                    {t.rename}
                  </Button>
                  {member.id !== me.id && (
                    <Button
                      kind="quiet"
                      aria-label={`${t.thisIsMe}: ${member.name}`}
                      onClick={() => rememberGroup(group.token, { name: group.name, me: member.id })}
                    >
                      {t.thisIsMe}
                    </Button>
                  )}
                  {member.id !== me.id && !used.has(member.id) && (
                    <Button
                      kind="quiet"
                      aria-label={`${t.remove}: ${member.name}`}
                      onClick={() => change((api, actorId) => api.removeMember(member.id, actorId))}
                    >
                      {t.remove}
                    </Button>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <Field label={t.addMember}>
          <input name="name" required maxLength={40} autoComplete="off" />
        </Field>
        <Button type="submit">{t.add}</Button>
      </form>
    </section>
  )
}
