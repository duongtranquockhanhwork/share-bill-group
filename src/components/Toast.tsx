'use client'

import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useMessages } from '@/client/i18n'

export type Notify = (text: string, undo?: () => void) => void

interface Toast {
  id: number
  text: string
  undo?: () => void
}

/** One short message at the bottom of the screen. It leaves by itself, but not while someone is on it. */
export function useToast(): { toast: ReactNode; notify: Notify } {
  const t = useMessages()
  const [toast, setToast] = useState<Toast | null>(null)
  const [held, setHeld] = useState(false)

  const notify = useCallback<Notify>((text, undo) => {
    setHeld(false)
    setToast({ id: Date.now(), text, undo })
  }, [])

  useEffect(() => {
    if (!toast || held) return
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast, held])

  return {
    notify,
    toast: (
      // The region is always in the page: screen readers only announce what changes inside one they already know.
      <div
        role="status"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {toast && (
          <div key={toast.id} className="toast">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  toast.undo?.()
                  setToast(null)
                }}
              >
                {t.undo}
              </button>
            )}
          </div>
        )}
      </div>
    ),
  }
}
