'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Group } from '@/core/model'
import { ApiError, fetchNewer } from './api'

const POLL_MS = 4000
/** Same name as in public/sw.js. */
const PAGE_CACHE = 'song-phang-v1'

/**
 * Keeps one group up to date. Asks the server for anything newer every few seconds while the page is
 * visible, and right away when it becomes visible again.
 */
export function useGroup(initial: Group) {
  const [group, setGroup] = useState(initial)
  const [online, setOnline] = useState(true)
  const { token, revision } = group

  // A slow poll can come back after a newer answer. Revisions only grow, so the older one is ignored.
  const accept = useCallback((next: Group) => {
    setOnline(true)
    setGroup((current) => (next.revision >= current.revision ? next : current))
  }, [])

  useEffect(() => {
    let stopped = false
    const refresh = async () => {
      if (document.hidden) return
      try {
        const newer = await fetchNewer(token, revision)
        if (stopped) return
        if (newer) accept(newer)
        else setOnline(true)
      } catch (error) {
        if (!stopped && error instanceof ApiError && error.problem === 'offline') setOnline(false)
      }
    }
    void refresh()
    const timer = setInterval(refresh, POLL_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [token, revision, accept])

  // The service worker stored this page as it was when it loaded. Store it again after each change, so
  // that opening it offline shows the latest group. The wait groups quick changes into one request.
  useEffect(() => {
    if (revision === initial.revision || !navigator.serviceWorker?.controller) return
    const timer = setTimeout(() => {
      caches
        .open(PAGE_CACHE)
        .then((cache) => cache.add(location.pathname))
        .catch(() => {})
    }, 1500)
    return () => clearTimeout(timer)
  }, [revision, initial.revision])

  return { group, accept, online }
}
