import { z } from 'zod'
import { BANKS } from '@/core/banks'
import { CATEGORIES, MAX_MEMBERS, MAX_NAME } from '@/core/model'
import { MAX_AMOUNT } from '@/core/money'
import { SPLIT_MODES } from '@/core/split'
import { isAccountNo } from '@/core/vietqr'

const name = z.string().trim().min(1).max(MAX_NAME)
const groupName = z.string().trim().min(1).max(60)
const id = z.uuid()
const amount = z.int().min(1).max(MAX_AMOUNT)
const day = z.iso.date()
/** Who is making the change. Links have no accounts behind them, so this is a claim, not proof. */
const actorId = id

export const newGroup = z.object({
  name: groupName,
  members: z.array(name).min(1).max(MAX_MEMBERS),
})

export const groupPatch = z.object({ actorId, name: groupName.optional(), closed: z.boolean().optional() })

export const newMember = z.object({ id, name, actorId: id.optional() })

export const memberPatch = z.object({
  actorId,
  name: name.optional(),
  bank: z
    .object({
      bin: z.enum(BANKS.map(([bin]) => bin)),
      accountNo: z.string().refine(isAccountNo),
      accountName: z.string().trim().max(60),
    })
    .nullable()
    .optional(),
})

export const expense = z.object({
  actorId,
  title: z.string().trim().min(1).max(80),
  category: z.enum(CATEGORIES),
  amount,
  payerId: id,
  mode: z.enum(SPLIT_MODES),
  spentOn: day,
  shares: z.array(z.object({ memberId: id, value: z.int().min(0).max(MAX_AMOUNT) })).min(1),
})
export const newExpense = expense.extend({ id })
export const expensePatch = expense.extend({ version: z.int().min(1) })

export const newPayment = z.object({
  id,
  actorId,
  fromId: id,
  toId: id,
  amount,
  paidOn: day,
  /** Set when the transfer comes from the settlement plan, so that two people cannot both record it. */
  planned: z.boolean().optional(),
})
export const byActor = z.object({ actorId })

export type NewGroup = z.infer<typeof newGroup>
export type GroupPatch = z.infer<typeof groupPatch>
export type NewMember = z.infer<typeof newMember>
export type MemberPatch = z.infer<typeof memberPatch>
export type ExpenseBody = z.infer<typeof expense>
export type NewExpense = z.infer<typeof newExpense>
export type ExpensePatch = z.infer<typeof expensePatch>
export type NewPayment = z.infer<typeof newPayment>
