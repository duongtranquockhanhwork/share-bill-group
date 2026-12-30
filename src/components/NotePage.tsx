import type { ReactNode } from 'react'
import { Note } from './Note'
import { TopBar } from './TopBar'

/** A page with only a message on it, printed on a note. */
export function NotePage({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <>
      <TopBar />
      <main className="message">
        <Note token="message" hue={6}>
          <h1>{title}</h1>
          <p>{hint}</p>
          <div className="actions">{children}</div>
        </Note>
      </main>
    </>
  )
}
