'use client'

import { Check, Copy, X } from 'lucide-react'
import {
  type ComponentProps,
  cloneElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useMessages } from '@/client/i18n'

export function Button({ kind = 'plain', ...props }: ComponentProps<'button'> & { kind?: 'main' | 'plain' | 'quiet' }) {
  return <button type="button" {...props} className={`btn btn-${kind} ${props.className ?? ''}`} />
}

export function IconButton({ label, ...props }: ComponentProps<'button'> & { label: string }) {
  return <button type="button" title={label} aria-label={label} {...props} className="icon-btn" />
}

/** A bottom sheet on phones and a centred dialog on wide screens. Mount it to open it. */
export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const t = useMessages()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
    >
      <header className="sheet-head">
        <h2 id={titleId}>{title}</h2>
        {onClose && (
          <IconButton label={t.close} onClick={onClose}>
            <X size={20} />
          </IconButton>
        )}
      </header>
      {children}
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

/** The palette follows the colours of Vietnamese banknotes, see globals.css. */
export function Avatar({ name, color }: { name: string; color: number }) {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? `${words.at(-2)?.[0] ?? ''}${words.at(-1)?.[0] ?? ''}` : name.slice(0, 2)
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
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return // blocked by the browser: the text stays visible to copy by hand
    }
    setDone(true)
    setTimeout(() => setDone(false), 1600)
  }
  return (
    <IconButton label={done ? t.copied : label} onClick={copy}>
      {done ? <Check size={18} /> : <Copy size={18} />}
    </IconButton>
  )
}
