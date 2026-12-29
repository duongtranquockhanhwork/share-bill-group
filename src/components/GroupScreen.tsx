'use client'

import { Plus, QrCode } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, groupApi } from '@/client/api'
import { rememberGroup, useKnownGroups } from '@/client/device'
import { useMessages } from '@/client/i18n'
import { useGroup } from '@/client/use-group'
import { balances } from '@/core/balances'
import type { Expense, Group, Member } from '@/core/model'
import { formatVnd, sum } from '@/core/money'
import { settle, type Transfer } from '@/core/settle'
import { crumpleToTrash } from '@/effects/crumple'
import { RollingAmount } from '@/effects/RollingAmount'
import { BankSheet } from './BankSheet'
import { ExpenseList } from './ExpenseList'
import { ExpenseSheet } from './ExpenseSheet'
import { HistoryPanel } from './HistoryPanel'
import { MembersPanel } from './MembersPanel'
import { Note } from './Note'
import { PaySheet } from './PaySheet'
import { SettlePanel } from './SettlePanel'
import { ShareSheet } from './ShareSheet'
import { TopBar } from './TopBar'
import { Avatar, Button } from './ui'
import { WhoSheet } from './WhoSheet'

const TABS = ['expenses', 'settle', 'members', 'history'] as const
type Tab = (typeof TABS)[number]

type Open =
  | { sheet: 'expense'; expense?: Expense }
  | { sheet: 'pay'; transfer: Transfer }
  | { sheet: 'bank'; member: Member; returnTo?: Transfer }
  | { sheet: 'share' }
  | { sheet: 'who' }

interface Toast {
  text: string
  undo?: () => void
}

/** Everything a panel needs to show the group and change it. */
export interface GroupContext {
  group: Group
  me: Member
  memberOf: (id: string) => Member
  /** Sends a change and shows the result. Problems appear in a toast. Resolves to false if it failed. */
  change: (work: (api: ReturnType<typeof groupApi>, actorId: string) => Promise<Group>) => Promise<boolean>
}

function showPopover(element: HTMLElement | null) {
  if (element && !element.matches(':popover-open')) element.showPopover()
}

export function GroupScreen({ initial }: { initial: Group }) {
  const t = useMessages()
  const { group, accept, online } = useGroup(initial)
  const known = useKnownGroups()
  const [tab, setTab] = useState<Tab>('expenses')
  const [open, setOpen] = useState<Open | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const mine = known?.find((entry) => entry.token === group.token)?.me
  const me = group.members.find((member) => member.id === mine) ?? null
  const api = useMemo(() => groupApi(group.token), [group.token])

  useEffect(() => rememberGroup(group.token, { name: group.name }), [group.token, group.name])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  const balance = useMemo(
    () =>
      balances(
        group.members.map((member) => member.id),
        group.expenses,
        group.payments,
      ),
    [group],
  )
  const plan = useMemo(() => settle(balance), [balance])

  const memberOf = useCallback(
    (id: string): Member => {
      const member = group.members.find((candidate) => candidate.id === id)
      if (!member) throw new Error(`Unknown member ${id}`)
      return member
    },
    [group.members],
  )

  const close = () => setOpen(null)

  async function change(work: (api: ReturnType<typeof groupApi>, actorId: string) => Promise<Group>): Promise<boolean> {
    if (!me) return false
    try {
      accept(await work(api, me.id))
      return true
    } catch (error) {
      setToast({ text: t.problems[error instanceof ApiError ? error.problem : 'server'] })
      return false
    }
  }

  async function removeItem(what: 'expenses' | 'payments', id: string, label: string) {
    close()
    const row = document.querySelector<HTMLElement>(`[data-item="${id}"]`)
    let removed: Group | undefined
    const [putBack] = await Promise.all([
      crumpleToTrash(row),
      change(async (calls, actor) => {
        removed = await calls.remove(what, id, actor)
        return group // keep the row in place until the animation has finished
      }),
    ])
    if (removed) {
      accept(removed)
      setToast({ text: t.deletedToast(label), undo: () => change((calls, actor) => calls.restore(what, id, actor)) })
    }
    putBack()
  }

  const spent = sum(group.expenses.map((expense) => expense.amount))
  const context = me && { group, me, memberOf, change }
  const myBalance = me ? (balance.get(me.id) ?? 0) : 0
  const myPart = me
    ? sum(group.expenses.map((expense) => expense.shares.find((share) => share.memberId === me.id)?.owed ?? 0))
    : 0

  return (
    <>
      <TopBar />
      <main className="group">
        {group.sample && <p className="banner">{t.sampleBanner}</p>}
        {!online && (
          <p className="banner banner-warn" role="status">
            {t.offline}
          </p>
        )}
        <aside className="group-side">
          <Note token={group.token}>
            <h1>{group.name}</h1>
            <p className="note-total">
              <span>{t.totalSpent}</span>
              <strong>
                <RollingAmount value={spent} />
              </strong>
            </p>
            <div className="note-people">
              <span className="avatars">
                {group.members.slice(0, 6).map((member) => (
                  <Avatar key={member.id} name={member.name} color={member.color} />
                ))}
              </span>
              <span>{t.people(group.members.length)}</span>
            </div>
          </Note>

          {me && (
            <section className={`mine ${myBalance > 0 ? 'is-plus' : myBalance < 0 ? 'is-minus' : ''}`}>
              {myBalance === 0 ? (
                <p className="mine-even">{t.youEven}</p>
              ) : (
                <p>
                  {myBalance > 0 ? t.youGet : t.youOwe}
                  <strong>
                    <RollingAmount value={Math.abs(myBalance)} />
                  </strong>
                </p>
              )}
              <p className="fine">{t.yourPart(formatVnd(myPart))}</p>
            </section>
          )}
          <Button className="share-btn" onClick={() => setOpen({ sheet: 'share' })}>
            <QrCode size={18} />
            {t.share}
          </Button>
        </aside>

        <div className="group-main">
          <div className="tabs" role="tablist">
            {TABS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={`tab-${name}`}
                aria-selected={tab === name}
                aria-controls="panel"
                onClick={() => setTab(name)}
              >
                {t.tabs[name]}
              </button>
            ))}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="tab-panel">
            {tab === 'expenses' && (
              <ExpenseList
                group={group}
                me={me}
                memberOf={memberOf}
                onOpen={(expense) => setOpen({ sheet: 'expense', expense })}
              />
            )}
            {context && tab === 'settle' && (
              <SettlePanel
                {...context}
                balance={balance}
                plan={plan}
                onPay={(transfer) => setOpen({ sheet: 'pay', transfer })}
                onRemove={(payment, label) => removeItem('payments', payment.id, label)}
              />
            )}
            {context && tab === 'members' && (
              <MembersPanel {...context} onBank={(member) => setOpen({ sheet: 'bank', member })} />
            )}
            {context && tab === 'history' && <HistoryPanel {...context} />}
          </div>
        </div>
      </main>

      {me && tab === 'expenses' && (
        <Button kind="main" className="fab" onClick={() => setOpen({ sheet: 'expense' })}>
          <Plus size={20} />
          {t.addExpense}
        </Button>
      )}

      {known && !me && (
        <WhoSheet
          group={group}
          onPick={(id, next) => {
            if (next) accept(next)
            rememberGroup(group.token, { name: group.name, me: id })
          }}
        />
      )}
      {open?.sheet === 'share' && <ShareSheet group={group} onClose={close} />}
      {context && open?.sheet === 'expense' && (
        <ExpenseSheet
          {...context}
          expense={open.expense}
          accept={accept}
          onClose={close}
          onRemove={(expense) => removeItem('expenses', expense.id, expense.title)}
        />
      )}
      {context && open?.sheet === 'pay' && (
        <PaySheet
          {...context}
          transfer={open.transfer}
          onClose={close}
          onAddBank={(member) => setOpen({ sheet: 'bank', member, returnTo: open.transfer })}
          onPaid={() => {
            close()
            setToast({ text: t.paymentSaved })
          }}
        />
      )}
      {context && open?.sheet === 'bank' && (
        <BankSheet
          {...context}
          member={memberOf(open.member.id)}
          onClose={() => setOpen(open.returnTo ? { sheet: 'pay', transfer: open.returnTo } : null)}
        />
      )}

      {toast && (
        // A popover sits above open dialogs, so problems are visible while a sheet is open.
        <div className="toast" role="status" popover="manual" ref={showPopover}>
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
    </>
  )
}
