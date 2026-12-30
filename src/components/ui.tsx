'use client'

import { Check, Copy, X } from 'lucide-react'
import {
  type ComponentProps,
  cloneElement,
  type ReactElement,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { copyText } from '@/client/clipboard'
import { useMessages } from '@/client/i18n'

export function Button({ kind = 'plain', ...props }: ComponentProps<'button'> & { kind?: 'main' | 'plain' | 'quiet' }) {
  return <button type="button" {...props} className={`btn btn-${kind} ${props.className ?? ''}`} />
}

export function IconButton({ label, ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props} className={`icon-btn ${props.className ?? ''}`} />
  )
}

interface SheetProps {
  title: string
  onClose: () => void
  /** True when closing would lose what the person typed. The sheet then asks first. */
  unsaved?: boolean
  /** Why the last attempt to save failed. Shown under the title, which stays in view while the sheet scrolls. */
  problem?: string | null
  children: ReactNode
}

/**
 * A bottom sheet on phones and a centred dialog on wide screens. Mount it to open it. The control marked with
 * data-autofocus gets the focus, otherwise the browser picks the first one.
 */
export function Sheet({ title, onClose, unsaved = false, problem, children }: SheetProps) {
  const t = useMessages()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [asking, setAsking] = useState(false)
  const pressedBackdrop = useRef(false)

  // A layout effect, because its cleanup runs while the dialog is still in the page. That is what lets the browser
  // give the focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog?.close()
  }, [])

  function requestClose() {
    if (unsaved && !asking) setAsking(true)
    else onClose()
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click is on the backdrop, and Escape does the same
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        requestClose()
      }}
      // Browsers close a dialog by force when Escape or Back is pressed twice in a row. Follow, or the page would
      // go on as if the sheet were still there.
      onClose={(event) => {
        if (event.target === event.currentTarget && !event.currentTarget.open) onClose()
      }}
      // The backdrop counts as the dialog itself. A drag that starts inside and ends outside is not a tap on it.
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) requestClose()
      }}
    >
      <header className="sheet-head">
        <h2 id={titleId}>{title}</h2>
        <IconButton label={t.close} onClick={requestClose}>
          <X size={20} />
        </IconButton>
        {problem && (
          <p className="form-error" role="alert">
            {problem}
          </p>
        )}
      </header>
      {children}
      {asking && (
        <div className="sheet-ask" role="alert">
          <strong>{t.discardAsk}</strong>
          <Button onClick={onClose}>{t.discard}</Button>
          <Button kind="main" ref={(button) => button?.focus()} onClick={() => setAsking(false)}>
            {t.keepTyping}
          </Button>
        </div>
      )}
    </dialog>
  )
}

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string | null
  children: ReactElement<{ 'aria-describedby'?: string; 'aria-invalid'?: boolean }>
}

/** A labelled control. The hint or error is tied to it as a description, so it is read after the name. */
export function Field({ label, hint, error, children }: FieldProps) {
  const noteId = useId()
  const note = error || hint
  return (
    <div className="field">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children */}
      <label>
        <span className="field-label">{label}</span>
        {cloneElement(children, { 'aria-describedby': note ? noteId : undefined, 'aria-invalid': Boolean(error) })}
      </label>
      {note && (
        <span id={noteId} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </span>
      )}
    </div>
  )
}

/** By character, not by code unit, so an emoji in a name is not cut in half. */
const start = (text: string, count: number) => [...text].slice(0, count).join('')

/** The palette follows the colours of Vietnamese banknotes, see src/styles/base.css. */
export function Avatar({ name, color }: { name: string; color: number }) {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? words.slice(-2).map((word) => start(word, 1)) : start(name, 2)
  return (
    <span className={`avatar hue-${color % 9}`} aria-hidden>
      {letters}
    </span>
  )
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useMessages()
  const [done, setDone] = useState(false)
  async function copy() {
    if (!(await copyText(text))) return // the text stays visible to copy by hand
    setDone(true)
    setTimeout(() => setDone(false), 1600)
  }
  return (
    <IconButton label={done ? t.copied : label} onClick={copy}>
      {done ? <Check size={18} /> : <Copy size={18} />}
    </IconButton>
  )
}
