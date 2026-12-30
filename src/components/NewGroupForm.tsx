'use client'

import { type FormEvent, useRef, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { MAX_MEMBERS, MAX_NAME } from '@/core/model'
import { nameKey } from '@/core/text'
import type { Messages } from '@/i18n'
import type { NewGroup } from '@/server/schemas'
import { Avatar, Button, Field } from './ui'

/** "Bình, Chi và Dũng" is three people. */
function splitNames(text: string): string[] {
  return text
    .split(/[,;\n]|\s(?:và|and|&)\s/i)
    .map((name) => name.trim())
    .filter(Boolean)
}

function read(form: HTMLFormElement): NewGroup {
  const data = new FormData(form)
  const text = (key: string) => String(data.get(key) ?? '').trim()
  return { name: text('name'), members: [text('me'), ...splitNames(text('others'))] }
}

/** The server checks all of this too, but cannot say which name it was. */
function check(members: string[], t: Messages): string | null {
  const long = members.find((name) => name.length > MAX_NAME)
  if (long) return t.nameTooLong([...long].slice(0, 20).join(''))
  const keys = members.map(nameKey)
  const twice = members.find((_, index) => keys.indexOf(keys[index] ?? '') !== index)
  if (twice) return t.nameTwice(twice)
  return members.length > MAX_MEMBERS ? t.problems['too-many-members'] : null
}

interface Props {
  busy: boolean
  problem: string | null
  onCreate: (group: NewGroup) => void
}

export function NewGroupForm({ busy, problem, onCreate }: Props) {
  const t = useMessages()
  const [members, setMembers] = useState<string[]>([])
  const [namesProblem, setNamesProblem] = useState<string | null>(null)
  const others = useRef<HTMLTextAreaElement>(null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const group = read(event.currentTarget)
    const wrong = check(group.members, t)
    setNamesProblem(wrong)
    if (wrong) others.current?.focus()
    else onCreate(group)
  }

  return (
    <form
      className="panel home-form"
      onSubmit={submit}
      onChange={(event) => {
        const typed = read(event.currentTarget).members
        setMembers(typed)
        // "An, An" may be on its way to "An, Anh", so a new complaint waits until the field is left.
        if (namesProblem) setNamesProblem(check(typed, t))
      }}
    >
      <h2>{t.newGroup}</h2>
      <Field label={t.groupName}>
        <input name="name" required maxLength={60} placeholder={t.groupNameHint} autoComplete="off" />
      </Field>
      <Field label={t.yourName}>
        <input name="me" required maxLength={MAX_NAME} placeholder={t.yourNameHint} autoComplete="given-name" />
      </Field>
      <Field label={t.otherPeople} hint={t.otherPeopleHint} error={namesProblem}>
        <textarea
          ref={others}
          name="others"
          rows={2}
          maxLength={1300}
          placeholder={t.otherPeopleExample}
          onBlur={() => setNamesProblem(check(members, t))}
        />
      </Field>
      {members.length > 1 && (
        <ul className="names">
          {members.map(
            (name, position) =>
              name && (
                // biome-ignore lint/suspicious/noArrayIndexKey: the position is also what decides the colour
                <li key={position}>
                  <Avatar name={name} color={position} />
                  <span>{name}</span>
                </li>
              ),
          )}
        </ul>
      )}
      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
      <Button type="submit" kind="main" disabled={busy}>
        {t.createGroup}
      </Button>
      <p className="fine">{t.noAccount}</p>
    </form>
  )
}
