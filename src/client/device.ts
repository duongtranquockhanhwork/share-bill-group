'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { setCookie } from './cookies'

/** A group this browser has opened, and who the person is in it. Never sent to the server. */
export interface KnownGroup {
  token: string
  name: string
  me: string | null
  /** The person chose to look around without picking a name, so do not ask again on every visit. */
  watching?: boolean
  /** What the person was owed (or owed, if negative) when the group was last open here. */
  balance?: number | null
}

const KEY = 'song-phang.groups'
const listeners = new Set<() => void>()

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? '[]'
  } catch {
    return '[]' // storage can be blocked, for example in some private windows
  }
}

function parse(text: string): KnownGroup[] {
  try {
    return JSON.parse(text)
  } catch {
    return []
  }
}

function write(groups: KnownGroup[]): void {
  const kept = groups.slice(0, 50)
  // The home page starts with these groups, so the server leaves room for that many.
  setCookie('groups', String(kept.length))
  const text = JSON.stringify(kept)
  if (text === read()) return
  try {
    localStorage.setItem(KEY, text)
  } catch {}
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** Most recently opened first. null while the page is still server-rendered HTML. */
export function useKnownGroups(): KnownGroup[] | null {
  const text = useSyncExternalStore(subscribe, read, () => null)
  return useMemo(() => (text === null ? null : parse(text)), [text])
}

export function rememberGroup(token: string, change: Partial<Omit<KnownGroup, 'token'>> & { name: string }): void {
  const groups = parse(read())
  const old = groups.find((group) => group.token === token)
  write([{ me: null, ...old, ...change, token }, ...groups.filter((group) => group.token !== token)])
}

/** Also drops the copies the service worker keeps for offline reading. */
export async function forgetGroup(token: string): Promise<void> {
  write(parse(read()).filter((group) => group.token !== token))
  if (!('caches' in window)) return
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) if (request.url.includes(token)) await cache.delete(request)
  }
}
