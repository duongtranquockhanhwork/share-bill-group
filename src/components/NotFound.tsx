'use client'

import { useMessages } from '@/client/i18n'
import { TopBar } from './TopBar'

export function NotFound() {
  const t = useMessages()
  return (
    <>
      <TopBar />
      <main className="missing">
        <h1>{t.notFoundTitle}</h1>
        <p>{t.notFoundHint}</p>
        <a className="btn btn-main" href="/">
          {t.home}
        </a>
      </main>
    </>
  )
}
