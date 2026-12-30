'use client'

import { Lock, Pencil, QrCode } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, type GroupApi, groupApi, type ProblemKey } from '@/client/api'
import { rememberGroup, useKnownGroups } from '@/client/device'
import { useMessages } from '@/client/i18n'
import { useGroup } from '@/client/use-group'
import { balances } from '@/core/balances'
import type { Expense, Group, Member } from '@/core/model'
import { sum } from '@/core/money'
import { settle, type Transfer } from '@/core/settle'
import { crumpleToTrash } from '@/effects/crumple'
import { RollingAmount } from '@/effects/RollingAmount'
import { ExpenseSheet } from './ExpenseSheet'
import { ExpensesPanel, type Filter, NO_FILTER } from './ExpensesPanel'
import { GroupNameSheet } from './GroupNameSheet'
import { HistoryPanel } from './HistoryPanel'
import { MemberSheet } from './MemberSheet'
import { MembersPanel } from './MembersPanel'
import { MineCard } from './MineCard'
import { Note } from './Note'
import { PaySheet } from './PaySheet'
import { SettlePanel } from './SettlePanel'
import { ShareSheet } from './ShareSheet'
import { Spending } from './Spending'
import { TABS, type Tab, TabBar } from './TabBar'
import { useToast } from './Toast'
import { TopBar } from './TopBar'
import { TransferSheet } from './TransferSheet'
import { Avatar, Button, IconButton } from './ui'
import { WhoSheet } from './WhoSheet'

type Open =
  | { sheet: 'expense'; expense?: Expense }
  | { sheet: 'pay'; transfer: Transfer; planned: boolean }
  | { sheet: 'transfer'; start?: Transfer }
  | { sheet: 'member'; id: string; back?: Open }
  | { sheet: 'share' }
  | { sheet: 'name' }
  | { sheet: 'who' }

/** Everything a panel needs to show the group and change it. */
export interface GroupContext {
  group: Group
  /** null for someone who is only looking and has not picked a name. */
  me: Member | null
  memberOf: (id: string) => Member
  /** Sends a change and shows the result, or what went wrong. Resolves to false if it failed. */
  change: (work: Work) => Promise<boolean>
}
type Work = (api: GroupApi, actorId: string) => Promise<Group>

/** Sheets show their own problems, because a message on the page behind them would be missed. */
export interface SheetContext extends GroupContext {
  problem: string | null
}

/** The open tab is part of the address, so that a reload comes back to it. Phones often reload a page they put aside. */
function useTab(): [Tab, (tab: Tab) => void] {
  const [tab, setTab] = useState<Tab>('expenses')
  useEffect(() => {
    const wanted = TABS.find((name) => location.hash === `#${name}`)
    if (wanted) setTab(wanted)
  }, [])
  const open = useCallback((next: Tab) => {
    setTab(next)
    history.replaceState(null, '', `${location.pathname}${next === 'expenses' ? '' : `#${next}`}`)
    scrollTo(0, 0)
  }, [])
  return [tab, open]
}

export function GroupScreen({ initial }: { initial: Group }) {
  const t = useMessages()
  const { group, accept, online } = useGroup(initial)
  const known = useKnownGroups()
  const [tab, openTab] = useTab()
  const [filter, setFilter] = useState<Filter>(NO_FILTER)
  const [open, setOpenSheet] = useState<Open | null>(null)
  const [problem, setProblem] = useState<ProblemKey | null>(null)
  const { toast, notify } = useToast()

  const entry = known?.find((candidate) => candidate.token === group.token)
  const me = group.members.find((member) => member.id === entry?.me) ?? null
  const api = useMemo(() => groupApi(group.token), [group.token])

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
  const myBalance = me && (balance.get(me.id) ?? 0)

  useEffect(
    () => rememberGroup(group.token, { name: group.name, balance: myBalance }),
    [group.token, group.name, myBalance],
  )

  const memberOf = useCallback(
    (id: string): Member => {
      const member = group.members.find((candidate) => candidate.id === id)
      if (!member) throw new Error(`Unknown member ${id}`)
      return member
    },
    [group.members],
  )

  function setOpen(next: Open | null) {
    setOpenSheet(next)
    setProblem(null)
  }
  const close = () => setOpen(null)

  /** Resolves to what went wrong, or null. */
  async function send(work: Work): Promise<ProblemKey | null> {
    if (!me) return 'invalid'
    try {
      accept(await work(api, me.id))
      return null
    } catch (error) {
      return error instanceof ApiError ? error.problem : 'server'
    }
  }
  async function change(work: Work): Promise<boolean> {
    const failed = await send(work)
    if (failed) notify(t.problems[failed])
    return !failed
  }
  async function changeFromSheet(work: Work): Promise<boolean> {
    setProblem(null)
    const failed = await send(work)
    setProblem(failed)
    return !failed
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
      notify(t.deletedToast(label), () => change((calls, actor) => calls.restore(what, id, actor)))
    }
    putBack()
  }

  const context: GroupContext = { group, me, memberOf, change }
  const sheet: SheetContext = { ...context, change: changeFromSheet, problem: problem && t.problems[problem] }
  const active = group.members.filter((member) => !member.left)
  const spent = sum(group.expenses.map((expense) => expense.amount))
  const isPlanned = (wanted: Transfer) =>
    plan.transfers.some(
      ({ fromId, toId, amount }) => fromId === wanted.fromId && toId === wanted.toId && amount === wanted.amount,
    )
  // Someone else may remove a person while a sheet about them is open here.
  const find = (id: string) => group.members.find((member) => member.id === id)
  const openMember = open?.sheet === 'member' ? find(open.id) : undefined

  return (
    <>
      <TopBar />
      <main className="group" data-tab={tab}>
        {group.sample && <p className="banner">{t.sampleBanner}</p>}
        {!online && (
          <p className="banner banner-warn" role="status">
            {t.offline}
          </p>
        )}
        <aside className="group-side">
          <Note token={group.token}>
            <div className="note-head">
              <h1>{group.name}</h1>
              {me && (
                <IconButton label={t.renameGroup} onClick={() => setOpen({ sheet: 'name' })}>
                  <Pencil size={16} />
                </IconButton>
              )}
            </div>
            <p className="note-total">
              <span>{t.totalSpent}</span>
              <strong>
                <RollingAmount value={spent} />
              </strong>
            </p>
            <div className="note-people">
              <span className="avatars">
                {active.slice(0, 4).map((member) => (
                  <Avatar key={member.id} name={member.name} color={member.color} />
                ))}
              </span>
              <span>{t.people(active.length)}</span>
              <Button onClick={() => setOpen({ sheet: 'share' })}>
                <QrCode size={16} />
                {t.share}
              </Button>
            </div>
            {group.expenses.length > 0 && plan.transfers.length === 0 && (
              // The words are also in the card below and in the "Settle up" tab.
              <span className="stamp" aria-hidden>
                {t.stamp}
              </span>
            )}
          </Note>

          {group.closedAt && (
            <p className="closed">
              <Lock size={16} aria-hidden />
              <span>
                <strong>{t.closedTitle}.</strong> {t.closedHint}
              </span>
            </p>
          )}
          {me && group.expenses.length > 0 && (
            <MineCard
              group={group}
              me={me}
              balance={myBalance ?? 0}
              plan={plan}
              onPay={(transfer) => setOpen({ sheet: 'pay', transfer, planned: true })}
              onSeePlan={() => openTab('settle')}
              onAddBank={() => setOpen({ sheet: 'member', id: me.id })}
            />
          )}
          {known && !me && (
            <section className="mine">
              <p>{t.viewOnly}</p>
              <p className="fine">{t.viewOnlyHint}</p>
              <Button kind="main" onClick={() => setOpen({ sheet: 'who' })}>
                {t.pickName}
              </Button>
            </section>
          )}
          {group.expenses.length > 0 && (
            <section className="wide-only">
              <h2>{t.whereItWent}</h2>
              <Spending
                expenses={group.expenses}
                picked={filter.category}
                onPick={(category) => {
                  setFilter({ ...filter, category })
                  openTab('expenses')
                }}
              />
            </section>
          )}
        </aside>

        <div className="group-main">
          <TabBar
            tab={tab}
            closed={group.closedAt !== null}
            onTab={openTab}
            onAdd={() => {
              setFilter(NO_FILTER) // a filter could hide what is about to be added
              setOpen(me ? { sheet: 'expense' } : { sheet: 'who' })
            }}
          />
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="tab-panel">
            {tab === 'expenses' && (
              <ExpensesPanel
                group={group}
                me={me}
                memberOf={memberOf}
                filter={filter}
                onFilter={setFilter}
                onOpen={(expense) => setOpen({ sheet: 'expense', expense })}
              />
            )}
            {tab === 'settle' && (
              <SettlePanel
                {...context}
                balance={balance}
                plan={plan}
                notify={notify}
                onPay={(transfer) => setOpen({ sheet: 'pay', transfer, planned: true })}
                onOther={() => setOpen({ sheet: 'transfer' })}
                onRemove={(payment, label) => removeItem('payments', payment.id, label)}
              />
            )}
            {tab === 'members' && (
              <MembersPanel
                {...context}
                onOpen={(member) => setOpen({ sheet: 'member', id: member.id })}
                onShare={() => setOpen({ sheet: 'share' })}
              />
            )}
            {tab === 'history' && <HistoryPanel {...context} />}
          </div>
        </div>
      </main>

      {known && !me && (open?.sheet === 'who' || (!open && !entry?.watching)) && (
        <WhoSheet
          group={group}
          onPick={(id, next) => {
            if (next) accept(next)
            rememberGroup(group.token, { name: group.name, me: id })
            close()
          }}
          onJustLook={() => {
            rememberGroup(group.token, { name: group.name, watching: true })
            close()
          }}
        />
      )}
      {open?.sheet === 'share' && <ShareSheet group={group} onClose={close} />}
      {open?.sheet === 'name' && <GroupNameSheet {...sheet} onClose={close} />}
      {open?.sheet === 'expense' && (
        <ExpenseSheet
          {...sheet}
          expense={open.expense}
          onClose={close}
          onRemove={(expense) => removeItem('expenses', expense.id, expense.title)}
        />
      )}
      {open?.sheet === 'transfer' && (
        <TransferSheet
          {...context}
          balance={balance}
          start={open.start}
          onClose={close}
          onNext={(transfer) => setOpen({ sheet: 'pay', transfer, planned: isPlanned(transfer) })}
        />
      )}
      {open?.sheet === 'pay' && find(open.transfer.fromId) && find(open.transfer.toId) && (
        <PaySheet
          {...sheet}
          transfer={open.transfer}
          planned={open.planned}
          outdated={open.planned && !isPlanned(open.transfer)}
          onClose={close}
          onAddBank={(member) => setOpen({ sheet: 'member', id: member.id, back: open })}
          onOther={() => setOpen({ sheet: 'transfer', start: open.transfer })}
          onPaid={(id) => {
            close()
            notify(t.paymentSaved, () => change((calls, actor) => calls.remove('payments', id, actor)))
          }}
        />
      )}
      {open?.sheet === 'member' && openMember && (
        <MemberSheet
          {...sheet}
          member={openMember}
          balance={balance.get(openMember.id) ?? 0}
          onClose={() => setOpen(open.back ?? null)}
        />
      )}

      {toast}
    </>
  )
}
