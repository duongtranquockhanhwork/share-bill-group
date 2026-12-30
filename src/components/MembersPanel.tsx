'use client'

import { ChevronRight, QrCode } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { bankName } from '@/core/banks'
import { MAX_NAME, type Member } from '@/core/model'
import type { GroupContext } from './GroupScreen'
import { Avatar, Button, Field } from './ui'

interface Props extends GroupContext {
  onOpen: (member: Member) => void
  onShare: () => void
}

export function MembersPanel({ group, me, change, onOpen, onShare }: Props) {
  const t = useMessages()
  const [busy, setBusy] = useState(false)
  const [active, left] = [group.members.filter((member) => !member.left), group.members.filter((member) => member.left)]

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name') ?? '').trim()
    setBusy(true)
    if (await change((api, actorId) => api.addMember({ id: newId(), name, actorId }))) form.reset()
    setBusy(false)
  }

  return (
    <>
      <section className="block">
        <ul className="members">
          {active.map((member) => (
            <li key={member.id}>
              <button type="button" disabled={!me} onClick={() => onOpen(member)}>
                <Avatar name={member.name} color={member.color} />
                <span className="member-text">
                  <strong>
                    {member.name}
                    {member.id === me?.id && ` (${t.you})`}
                  </strong>
                  <span>
                    {member.accountNo
                      ? `${bankName(member.bankBin ?? '')} …${member.accountNo.slice(-4)}`
                      : t.noBankYet}
                  </span>
                </span>
                {me && <ChevronRight size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        {me && (
          <form className="inline-form" onSubmit={add}>
            <Field label={t.addMember}>
              <input name="name" required maxLength={MAX_NAME} autoComplete="off" />
            </Field>
            <Button type="submit" disabled={busy}>
              {t.add}
            </Button>
          </form>
        )}
        <Button className="after-list" onClick={onShare}>
          <QrCode size={18} />
          {t.share}
        </Button>
      </section>
      {left.length > 0 && (
        <section className="block">
          <h2>{t.leftGroup}</h2>
          <ul className="members has-left">
            {left.map((member) => (
              <li key={member.id}>
                <Avatar name={member.name} color={member.color} />
                <span className="member-text">{member.name}</span>
                {me && (
                  <Button
                    aria-label={`${t.bringBack}: ${member.name}`}
                    onClick={() => change((api, actorId) => api.returnMember(member.id, actorId))}
                  >
                    {t.bringBack}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
