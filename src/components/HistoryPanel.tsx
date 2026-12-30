'use client'

import {
  ArrowLeftRight,
  Landmark,
  Lock,
  LockOpen,
  type LucideIcon,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserMinus,
  UserPen,
  UserPlus,
} from 'lucide-react'
import { useDay, useLang, useMessages } from '@/client/i18n'
import { localDay, today } from '@/client/today'
import { type Change, type EventKind, HISTORY_LIMIT } from '@/core/model'
import { formatVnd } from '@/core/money'
import type { GroupContext } from './GroupScreen'
import { Button } from './ui'

const ICONS: Record<EventKind, LucideIcon> = {
  'group.created': Sparkles,
  'group.renamed': Pencil,
  'group.closed': Lock,
  'group.reopened': LockOpen,
  'member.added': UserPlus,
  'member.renamed': UserPen,
  'member.bank': Landmark,
  'member.removed': UserMinus,
  'member.left': UserMinus,
  'member.returned': UserPlus,
  'expense.added': Plus,
  'expense.edited': Pencil,
  'expense.deleted': Trash2,
  'expense.restored': RotateCcw,
  'payment.added': ArrowLeftRight,
  'payment.deleted': Trash2,
  'payment.restored': RotateCcw,
}

export function HistoryPanel({ group, me, change }: GroupContext) {
  const t = useMessages()
  const day = useDay()
  const time = new Intl.DateTimeFormat(useLang() === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  const deleted = new Set(group.deletedIds)
  // Only the newest "deleted" line of an item gets the restore button.
  const latest = new Map([...group.history].reverse().map((event) => [event.subjectId, event.id]))
  const [now, before] = [today(), localDay(new Date(Date.now() - 86_400_000))]
  const heading = (date: string) => (date === now ? t.today : date === before ? t.yesterday : day(date))

  /** Splits and categories are stored as codes, so the log can be read in either language. */
  function show(field: Change['field'], value: string): string {
    if (field === 'category') return t.categories[value as keyof typeof t.categories] ?? value
    if (field === 'date') return day(value)
    if (field !== 'split') return value
    const [mode = '', shares = ''] = value.split('|')
    return `${t.modes[mode as keyof typeof t.modes] ?? mode} (${shares})`
  }

  return (
    <>
      {[...Map.groupBy(group.history, (event) => localDay(new Date(event.at)))].map(([date, events]) => (
        <section key={date} className="day">
          <h2>{heading(date)}</h2>
          <ol className="history">
            {events.map((event) => {
              const Icon = ICONS[event.kind]
              const what = event.kind.startsWith('expense') ? 'expenses' : 'payments'
              const { subjectId } = event
              const canRestore =
                me !== null && subjectId !== null && deleted.has(subjectId) && latest.get(subjectId) === event.id
              return (
                <li key={event.id}>
                  <span className="row-icon">
                    <Icon size={18} aria-hidden />
                  </span>
                  <p>
                    <strong>{event.actor}</strong> {t.events[event.kind](event.label)}{' '}
                    {event.amount !== null && <span className="history-amount">{formatVnd(event.amount)}</span>}
                  </p>
                  <time dateTime={event.at}>{time.format(new Date(event.at))}</time>
                  {event.changes.length > 0 && (
                    <ul>
                      {event.changes.map(({ field, before, after }) => (
                        <li key={field}>
                          {t.fields[field]}: <del>{show(field, before)}</del> → <ins>{show(field, after)}</ins>
                        </li>
                      ))}
                    </ul>
                  )}
                  {canRestore && !(what === 'expenses' && group.closedAt) && (
                    <Button onClick={() => change((api, actorId) => api.restore(what, subjectId, actorId))}>
                      <RotateCcw size={16} />
                      {t.restore}
                    </Button>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      {group.history.length === HISTORY_LIMIT && <p className="fine history-end">{t.historyLimit(HISTORY_LIMIT)}</p>}
    </>
  )
}
