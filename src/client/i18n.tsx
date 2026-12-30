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

/**
 * "2026-12-20" → "CN, 20/12" or "Sun, 20/12". Written without Intl, because Safari shortens Vietnamese weekdays
 * differently from Node, and React then throws away the page the server sent.
 */
export function dayText(day: string, weekdays: readonly string[]): string {
  const [, month, date] = day.split('-')
  return `${weekdays[new Date(day).getUTCDay()]}, ${date}/${month}`
}

export function useDay(): (day: string) => string {
  const { weekdays } = useMessages()
  return (day) => dayText(day, weekdays)
}
