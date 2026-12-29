'use client'

import { useEffect } from 'react'

export function ServiceWorker() {
  useEffect(() => {
    // Not in development, where a stored page would hide the change you just made.
    if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {})
  }, [])
  return null
}
