'use client'

import { type FormEvent, useState } from 'react'
import { useMessages } from '@/client/i18n'
import type { SheetContext } from './GroupScreen'
import { Button, Field, Sheet } from './ui'

export function GroupNameSheet({ group, change, problem, onClose }: SheetContext & { onClose: () => void }) {
  const t = useMessages()
  const [name, setName] = useState(group.name)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    if (await change((api, actorId) => api.update({ actorId, name }))) onClose()
    else setBusy(false)
  }

  return (
    <Sheet title={t.renameGroup} onClose={onClose} problem={problem}>
      <form className="sheet-body" onSubmit={submit}>
        <Field label={t.groupName}>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={60}
            autoComplete="off"
            data-autofocus
          />
        </Field>
        <footer className="sheet-foot">
          <Button type="submit" kind="main" disabled={busy || !name.trim()}>
            {t.save}
          </Button>
        </footer>
      </form>
    </Sheet>
  )
}
