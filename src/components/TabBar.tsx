import { ArrowLeftRight, History, Lock, type LucideIcon, Plus, ReceiptText, Users } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { useMessages } from '@/client/i18n'
import { Button } from './ui'

export const TABS = ['expenses', 'settle', 'members', 'history'] as const
export type Tab = (typeof TABS)[number]

const ICONS: Record<Tab, LucideIcon> = {
  expenses: ReceiptText,
  settle: ArrowLeftRight,
  members: Users,
  history: History,
}

interface Props {
  tab: Tab
  closed: boolean
  onTab: (tab: Tab) => void
  onAdd: () => void
}

/**
 * Docked at the bottom of the screen on phones, with the add button in the middle. On wide screens it is a normal
 * row above the panel. Arrow keys move between tabs, as they do in desktop apps.
 */
export function TabBar({ tab, closed, onTab, onAdd }: Props) {
  const t = useMessages()

  function move(event: KeyboardEvent) {
    const at = TABS.indexOf(tab)
    const steps: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 }
    const next = TABS.at((steps[event.key] ?? Number.NaN) % TABS.length)
    if (steps[event.key] === undefined || !next) return
    event.preventDefault()
    onTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div className="bar">
      <div className="tabs" role="tablist" onKeyDown={move}>
        {TABS.map((name) => {
          const Icon = ICONS[name]
          return (
            <button
              key={name}
              type="button"
              role="tab"
              id={`tab-${name}`}
              aria-selected={tab === name}
              aria-controls="panel"
              tabIndex={tab === name ? 0 : -1}
              onClick={() => onTab(name)}
            >
              <Icon size={20} aria-hidden />
              {t.tabs[name]}
            </button>
          )
        })}
      </div>
      {closed ? (
        <Button className="add is-closed" onClick={() => onTab('settle')}>
          <Lock size={20} />
          <span>{t.closedTitle}</span>
        </Button>
      ) : (
        <Button kind="main" className="add" onClick={onAdd}>
          <Plus size={22} />
          <span>{t.addExpense}</span>
        </Button>
      )}
    </div>
  )
}
