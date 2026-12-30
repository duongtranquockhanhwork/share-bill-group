'use client'

import { type FormEvent, useState } from 'react'
import { ApiError, groupApi, type ProblemKey } from '@/client/api'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { type Group, MAX_NAME } from '@/core/model'
import { Avatar, Button, Field, Sheet } from './ui'

interface Props {
  group: Group
  onPick: (id: string, next?: Group) => void
  onJustLook: () => void
}

/** Shown when a link is opened for the first time on a device. */
export function WhoSheet({ group, onPick, onJustLook }: Props) {
  const t = useMessages()
  const [isNew, setIsNew] = useState(false)
  const [id] = useState(() => newId())
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ProblemKey | null>(null)

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    setBusy(true)
    setProblem(null)
    try {
      onPick(id, await groupApi(group.token).addMember({ id, name }))
    } catch (error) {
      setProblem(error instanceof ApiError ? error.problem : 'server')
      setBusy(false)
    }
  }

  return (
    <Sheet title={t.whoAreYou} onClose={onJustLook}>
      <div className="sheet-body">
        <p className="fine">{t.whoHint}</p>
        <div className="who">
          {group.members.map((member) => (
            <button key={member.id} type="button" onClick={() => onPick(member.id)}>
              <Avatar name={member.name} color={member.color} />
              {member.name}
            </button>
          ))}
        </div>
        {isNew ? (
          <form className="inline-form" onSubmit={join}>
            <Field label={t.yourName} error={problem && t.problems[problem]}>
              <input
                name="name"
                required
                maxLength={MAX_NAME}
                autoComplete="given-name"
                ref={(input) => input?.focus()}
              />
            </Field>
            <Button type="submit" kind="main" disabled={busy}>
              {t.joinGroup}
            </Button>
          </form>
        ) : (
          <Button onClick={() => setIsNew(true)}>{t.imNew}</Button>
        )}
        <Button kind="quiet" onClick={onJustLook}>
          {t.justLook}
        </Button>
      </div>
    </Sheet>
  )
}
