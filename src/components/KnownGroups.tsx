import { X } from 'lucide-react'
import type { KnownGroup } from '@/client/device'
import { useMessages } from '@/client/i18n'
import { formatVnd } from '@/core/money'
import { Note } from './Note'
import { IconButton } from './ui'

interface Props {
  /** null in the HTML from the server, which only knows how many there are. Blank notes hold their places. */
  groups: KnownGroup[] | null
  count: number
  onForget: (group: KnownGroup) => void
}

export function KnownGroups({ groups, count, onForget }: Props) {
  const t = useMessages()

  function position({ balance }: KnownGroup): string | null {
    if (typeof balance !== 'number') return null
    if (balance === 0) return t.youEven
    return `${balance > 0 ? t.youGet : t.youOwe} ${formatVnd(Math.abs(balance))}`
  }

  return (
    <section className="home-known">
      <h1>{t.groupsHere}</h1>
      <ul>
        {groups
          ? groups.map((group) => (
              <li key={group.token}>
                <Note token={group.token}>
                  <p>
                    <a href={`/g/${group.token}`}>{group.name}</a>
                    <span>{position(group)}</span>
                  </p>
                  <IconButton label={t.forget(group.name)} onClick={() => onForget(group)}>
                    <X size={18} />
                  </IconButton>
                </Note>
              </li>
            ))
          : Array.from({ length: count }, (_, place) => `blank-${place}`).map((key) => (
              <li key={key} className="note-blank" aria-hidden />
            ))}
      </ul>
    </section>
  )
}
