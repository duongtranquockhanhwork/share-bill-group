import type { Share, SplitMode } from './split.ts'

/** Limits that both the forms and the server need to know. */
export const MAX_MEMBERS = 30
export const MAX_NAME = 40
/** How many lines of history a group is sent with. */
export const HISTORY_LIMIT = 200

export const CATEGORIES = ['food', 'drinks', 'transport', 'stay', 'tickets', 'shopping', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface Member {
  id: string
  name: string
  /** Position in the note palette. */
  color: number
  bankBin: string | null
  accountNo: string | null
  accountName: string | null
  /** No longer in the group. Old expenses still need the name, but new ones do not include this person. */
  left: boolean
}

export interface ExpenseShare extends Share {
  /** What was typed: parts for "shares", đồng for "exact", 1 for "equal". */
  value: number
}

export interface Expense {
  id: string
  title: string
  category: Category
  amount: number
  payerId: string
  mode: SplitMode
  /** Calendar day, YYYY-MM-DD. */
  spentOn: string
  shares: ExpenseShare[]
  /** Goes up by one on every edit. An edit must name the version it started from. */
  version: number
}

export interface Payment {
  id: string
  fromId: string
  toId: string
  amount: number
  paidOn: string
}

export type EventKind =
  | 'group.created'
  | 'group.renamed'
  | 'group.closed'
  | 'group.reopened'
  | 'member.added'
  | 'member.renamed'
  | 'member.bank'
  | 'member.removed'
  | 'member.left'
  | 'member.returned'
  | 'expense.added'
  | 'expense.edited'
  | 'expense.deleted'
  | 'expense.restored'
  | 'payment.added'
  | 'payment.deleted'
  | 'payment.restored'

export interface Change {
  field: 'title' | 'amount' | 'payer' | 'split' | 'date' | 'category' | 'name'
  before: string
  after: string
}

export interface HistoryEvent {
  id: number
  kind: EventKind
  /** The name at the time, so the log still reads right after a rename. */
  actor: string
  subjectId: string | null
  /** What the change was about: an expense title, a member name. */
  label: string
  amount: number | null
  changes: Change[]
  /** ISO time in UTC. */
  at: string
}

export interface Group {
  token: string
  name: string
  sample: boolean
  createdAt: string
  /** When the books were closed. Until they are opened again, expenses cannot change but transfers can be recorded. */
  closedAt: string | null
  /** Goes up by one on every change. Clients send it back to ask "anything new?". */
  revision: number
  members: Member[]
  /** Newest first. */
  expenses: Expense[]
  payments: Payment[]
  history: HistoryEvent[]
  /** Deleted expenses and payments that can still be restored. */
  deletedIds: string[]
}
