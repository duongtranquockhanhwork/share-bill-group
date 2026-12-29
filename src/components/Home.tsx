'use client'

import { ArrowRight, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { ApiError, createGroup, createSampleGroup, type ProblemKey } from '@/client/api'
import { forgetGroup, rememberGroup, useKnownGroups } from '@/client/device'
import { useMessages } from '@/client/i18n'
import type { Group } from '@/core/model'
import { Note } from './Note'
import { TopBar } from './TopBar'
import { Button, Field, IconButton } from './ui'

export function Home() {
  const t = useMessages()
  const known = useKnownGroups()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ProblemKey | null>(null)

  async function open(make: () => Promise<Group>) {
    setBusy(true)
    setProblem(null)
    try {
      const group = await make()
      rememberGroup(group.token, { name: group.name, me: group.members[0]?.id ?? null })
      // A full page load rather than a client-side one, so the service worker stores the page for offline use.
      location.assign(`/g/${group.token}`)
    } catch (error) {
      setProblem(error instanceof ApiError ? error.problem : 'server')
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '').trim()
    const others = text('others')
      .split(/[,\n]/)
      .map((name) => name.trim())
      .filter(Boolean)
    void open(() => createGroup({ name: text('name'), members: [text('me'), ...others] }))
  }

  return (
    <>
      <TopBar />
      <main className="home">
        <section className="home-intro">
          <h1>{t.tagline}</h1>
          <p>{t.intro}</p>
          <div className="home-sample">
            <Button disabled={busy} onClick={() => open(createSampleGroup)}>
              {t.trySample}
              <ArrowRight size={18} />
            </Button>
            <span>{t.sampleHint}</span>
          </div>
        </section>

        <form className="panel home-form" onSubmit={submit}>
          <h2>{t.newGroup}</h2>
          <Field label={t.groupName}>
            <input name="name" required maxLength={60} placeholder={t.groupNameHint} autoComplete="off" />
          </Field>
          <Field label={t.yourName}>
            <input name="me" required maxLength={40} autoComplete="given-name" />
          </Field>
          <Field label={t.otherPeople} hint={t.otherPeopleHint}>
            <textarea name="others" rows={2} maxLength={1200} />
          </Field>
          {problem && (
            <p className="form-error" role="alert">
              {t.problems[problem]}
            </p>
          )}
          <Button type="submit" kind="main" disabled={busy}>
            {t.createGroup}
          </Button>
          <p className="fine">{t.noAccount}</p>
        </form>

        {known && known.length > 0 && (
          <section className="home-known">
            <h2>{t.groupsHere}</h2>
            <ul>
              {known.map((group) => (
                <li key={group.token}>
                  <Note token={group.token}>
                    <a href={`/g/${group.token}`}>{group.name}</a>
                    <IconButton label={t.forget(group.name)} onClick={() => forgetGroup(group.token)}>
                      <X size={18} />
                    </IconButton>
                  </Note>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}
