'use client'

import { useSyncExternalStore } from 'react'
import { setCookie } from '@/client/cookies'
import { THEME_COLOR } from './theme-color'

export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()
let animation: number | undefined

export function isDark(): boolean {
  const chosen = document.documentElement.dataset.theme
  return chosen ? chosen === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
}

/** Kept in a cookie so the server can send the right colours in the first response. */
export function setTheme(theme: Theme): void {
  const root = document.documentElement
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-anim')
    window.clearTimeout(animation)
    animation = window.setTimeout(() => root.classList.remove('theme-anim'), 700)
  }
  root.dataset.theme = theme
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
    meta.content = THEME_COLOR[theme]
  setCookie('theme', theme)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  const media = matchMedia('(prefers-color-scheme: dark)')
  listeners.add(listener)
  media.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', listener)
  }
}

export function useDark(): boolean {
  return useSyncExternalStore(subscribe, isDark, () => false)
}
