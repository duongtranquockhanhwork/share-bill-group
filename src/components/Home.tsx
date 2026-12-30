'use client'

import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { ApiError, createGroup, createSampleGroup, type ProblemKey } from '@/client/api'
import { forgetGroup, type KnownGroup, rememberGroup, useKnownGroups } from '@/client/device'
import { useMessages } from '@/client/i18n'
import type { Group } from '@/core/model'
import { KnownGroups } from './KnownGroups'
import { NewGroupForm } from './NewGroupForm'
import { QuickSplit } from './QuickSplit'
import { useToast } from './Toast'
import { TopBar } from './TopBar'
import { Button } from './ui'

const REPOSITORY = 'https://github.com/duongtranquockhanhwork/share-bill-group'

/** Starts with an introduction, or with the groups this browser has already opened. */
export function Home({ groupCount }: { groupCount: number }) {
  const t = useMessages()
  const known = useKnownGroups()
  const count = known?.length ?? groupCount
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ProblemKey | null>(null)
  const { toast, notify } = useToast()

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

  function forget(group: KnownGroup) {
    void forgetGroup(group.token)
    // The link may not be written down anywhere else, and without it nobody can find the group again.
    notify(t.forgotten(group.name), () => rememberGroup(group.token, group))
  }

  return (
    <>
      <TopBar />
      <main className="home">
        {count > 0 ? (
          <KnownGroups groups={known} count={count} onForget={forget} />
        ) : (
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
        )}
        <NewGroupForm
          busy={busy}
          problem={problem && t.problems[problem]}
          onCreate={(group) => open(() => createGroup(group))}
        />
        <QuickSplit />
      </main>
      <footer className="foot">
        <a href={REPOSITORY}>{t.sourceCode}</a>
      </footer>
      {toast}
    </>
  )
}
