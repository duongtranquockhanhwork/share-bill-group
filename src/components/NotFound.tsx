'use client'

import { useMessages } from '@/client/i18n'
import { NotePage } from './NotePage'

export function NotFound() {
  const t = useMessages()
  return (
    <NotePage title={t.notFoundTitle} hint={t.notFoundHint}>
      <a className="btn btn-main" href="/">
        {t.home}
      </a>
    </NotePage>
  )
}
