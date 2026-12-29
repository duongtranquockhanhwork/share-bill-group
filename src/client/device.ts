'use client'

import { useMemo, useSyncExternalStore } from 'react'

/** Groups this browser has opened, newest first, and who the person is in each. Never sent to the server. */
export interface KnownGroup {
  token: string
  name: string
  me: string | null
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
  try {
    localStorage.setItem(KEY, JSON.stringify(groups.slice(0, 50)))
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

/** null while the page is still server-rendered HTML. */
export function useKnownGroups(): KnownGroup[] | null {
  const text = useSyncExternalStore(subscribe, read, () => null)
  return useMemo(() => (text === null ? null : parse(text)), [text])
}

export function rememberGroup(token: string, change: Partial<Omit<KnownGroup, 'token'>> & { name: string }): void {
  const groups = parse(read())
  const old = groups.find((group) => group.token === token)
  if (old && old.name === change.name && (change.me === undefined || change.me === old.me)) return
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
