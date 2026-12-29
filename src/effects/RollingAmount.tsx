'use client'

import { useEffect, useRef, useState } from 'react'
import { formatVnd } from '@/core/money'

/** When the amount changes, its digits spin and stop one after another from left to right. */
export function RollingAmount({ value }: { value: number }) {
  const text = formatVnd(value)
  const [shown, setShown] = useState(text)
  const previous = useRef(text)

  useEffect(() => {
    if (previous.current === text) return
    previous.current = text
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(text)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const settled = Math.floor((now - start - 200) / 60)
      if (settled >= text.length) return setShown(text)
      setShown(
        text.replace(/\d/g, (digit, index) => (index <= settled ? digit : String(Math.floor(Math.random() * 10)))),
      )
      frame = requestAnimationFrame(step)
    })
    return () => {
      cancelAnimationFrame(frame)
      setShown(text)
    }
  }, [text])

  return (
    <>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
