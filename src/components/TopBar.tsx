'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { useLang, useMessages } from '@/client/i18n'
import { ThemeSwitch } from '@/effects/ThemeSwitch'
import { LANG_COOKIE } from '@/i18n'

export function TopBar({ children }: { children?: ReactNode }) {
  const t = useMessages()
  const lang = useLang()
  const router = useRouter()
  function switchLanguage() {
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing in some browsers
    document.cookie = `${LANG_COOKIE}=${lang === 'vi' ? 'en' : 'vi'}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }
  return (
    <header className="topbar">
      <a className="wordmark" href="/">
        {t.appName}
      </a>
      {children}
      <button type="button" className="lang" lang={lang === 'vi' ? 'en' : 'vi'} onClick={switchLanguage}>
        {t.language}
      </button>
      <ThemeSwitch />
    </header>
  )
}
