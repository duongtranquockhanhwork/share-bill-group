'use client'

import { RotateCcw } from 'lucide-react'
import { useDay, useLang, useMessages } from '@/client/i18n'
import type { Change } from '@/core/model'
import { formatVnd } from '@/core/money'
import type { GroupContext } from './GroupScreen'
import { Button } from './ui'

export function HistoryPanel({ group, change }: GroupContext) {
  const t = useMessages()
  const day = useDay()
  const time = new Intl.DateTimeFormat(useLang() === 'vi' ? 'vi-VN' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  })
  const deleted = new Set(group.deletedIds)
  // Only the newest "deleted" line of an item gets the restore button.
  const latest = new Map([...group.history].reverse().map((event) => [event.subjectId, event.id]))

  /** Splits and categories are stored as codes, so the log can be read in either language. */
  function show(field: Change['field'], value: string): string {
    if (field === 'category') return t.categories[value as keyof typeof t.categories] ?? value
    if (field === 'date') return day(value)
    if (field !== 'split') return value
    const [mode = '', shares = ''] = value.split('|')
    return `${t.modes[mode as keyof typeof t.modes] ?? mode} (${shares})`
  }

  return (
    <ol className="history">
      {group.history.map((event) => {
        const what = event.kind.startsWith('expense') ? 'expenses' : 'payments'
        const { subjectId } = event
        const canRestore = subjectId !== null && deleted.has(subjectId) && latest.get(subjectId) === event.id
        return (
          <li key={event.id}>
            <p>
              <strong>{event.actor}</strong> {t.events[event.kind](event.label)}
              {event.amount !== null && <span className="history-amount"> {formatVnd(event.amount)}</span>}
            </p>
            {event.changes.length > 0 && (
              <ul>
                {event.changes.map(({ field, before, after }) => (
                  <li key={field}>
                    {t.fields[field]}: <del>{show(field, before)}</del> → <ins>{show(field, after)}</ins>
                  </li>
                ))}
              </ul>
            )}
            <time dateTime={event.at}>{time.format(new Date(event.at))}</time>
            {canRestore && (
              <Button onClick={() => change((api, actorId) => api.restore(what, subjectId, actorId))}>
                <RotateCcw size={16} />
                {t.restore}
              </Button>
            )}
          </li>
        )
      })}
    </ol>
  )
}
