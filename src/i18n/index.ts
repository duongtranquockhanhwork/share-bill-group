import { en } from './en'
import { type Messages, vi } from './vi'

export type Lang = 'vi' | 'en'
export type { Messages }
export const LANG_COOKIE = 'lang'

export function toLang(value: string | undefined): Lang {
  return value === 'en' ? 'en' : 'vi'
}

export function messages(lang: Lang): Messages {
  return lang === 'en' ? en : vi
}
