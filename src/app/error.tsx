'use client'

import { useMessages } from '@/client/i18n'
import { NotePage } from '@/components/NotePage'
import { Button } from '@/components/ui'

/** Shown when a page fails to draw. Without it, people get a blank screen and a line in English. */
export default function ErrorPage() {
  const t = useMessages()
  return (
    <NotePage title={t.errorTitle} hint={t.errorHint}>
      <Button kind="main" onClick={() => location.reload()}>
        {t.retry}
      </Button>
      <a className="btn" href="/">
        {t.home}
      </a>
    </NotePage>
  )
}
