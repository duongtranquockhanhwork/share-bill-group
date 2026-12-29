'use client'

import { createContext, type ReactNode, use } from 'react'
import { type Lang, type Messages, messages } from '@/i18n'

const LangContext = createContext<Lang>('vi')

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>
}

export function useLang(): Lang {
  return use(LangContext)
}

export function useMessages(): Messages {
  return messages(use(LangContext))
}

/** "2026-12-20" → "CN, 20/12" or "Sun, 20/12". Pure text work, so server and browser always agree. */
export function useDay(): (day: string) => string {
  const locale = useLang() === 'vi' ? 'vi-VN' : 'en-GB'
  const format = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })
  return (day) => format.format(new Date(`${day}T00:00:00Z`))
}
