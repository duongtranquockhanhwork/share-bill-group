'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { setCookie } from '@/client/cookies'
import { useLang, useMessages } from '@/client/i18n'
import { ThemeSwitch } from '@/effects/ThemeSwitch'

export function TopBar({ children }: { children?: ReactNode }) {
  const t = useMessages()
  const lang = useLang()
  const router = useRouter()
  function switchLanguage() {
    setCookie('lang', lang === 'vi' ? 'en' : 'vi')
    router.refresh()
  }
  return (
    <header className="topbar">
      <a className="wordmark" href="/">
        {/* The same level "=" as on the app icon. */}
        <svg viewBox="0 0 28 28" aria-hidden>
          <rect width="28" height="28" rx="8" fill="var(--accent)" />
          <path d="M8 9.5h12v3.2H8zM8 15.5h12v3.2H8z" fill="var(--on-accent)" />
        </svg>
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
