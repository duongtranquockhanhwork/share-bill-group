import { sum } from './money.ts'

export interface Transfer {
  fromId: string
  toId: string
  amount: number
}

export interface Settlement {
  transfers: Transfer[]
  /** true when no plan with fewer transfers exists, false when the group was too big to prove it. */
  optimal: boolean
}

interface Entry {
  id: string
  amount: number
}

/** The exact search visits 2^n subsets, so past this many people we fall back to the greedy plan. */
export const EXACT_LIMIT = 16

/**
 * Finds who should pay whom so that every balance becomes zero.
 *
 * A set of k people whose balances sum to zero can settle among themselves with k - 1 transfers.
 * So the fewest transfers for n people is n minus the largest number of zero-sum sets they can be
 * divided into. Finding that division is NP-hard, so it is solved exactly for small groups and
 * approximated for large ones.
 */
export function settle(balances: ReadonlyMap<string, number>, exactLimit = EXACT_LIMIT): Settlement {
  const entries = [...balances].map(([id, amount]) => ({ id, amount })).filter((entry) => entry.amount !== 0)
  if (sum(entries.map((entry) => entry.amount)) !== 0) throw new Error('Balances must sum to zero')
  // A fixed order makes the plan the same on every phone.
  entries.sort((a, b) => b.amount - a.amount || (a.id < b.id ? -1 : 1))

  const { pairs, rest } = takeOppositePairs(entries)
  const optimal = rest.length <= exactLimit
  const groups = optimal ? zeroSumGroups(rest) : [rest]
  return { transfers: [...pairs, ...groups].flatMap(greedy), optimal }
}

/**
 * Two people with opposite balances can always be settled together without losing optimality:
 * moving them out of whatever sets they were in leaves the number of zero-sum sets the same or higher.
 */
function takeOppositePairs(entries: Entry[]): { pairs: Entry[][]; rest: Entry[] } {
  const pairs: Entry[][] = []
  const waiting = new Map<number, Entry[]>()
  for (const entry of entries) {
    const partner = waiting.get(-entry.amount)?.pop()
    if (partner) pairs.push([partner, entry])
    else waiting.set(entry.amount, [...(waiting.get(entry.amount) ?? []), entry])
  }
  const left = new Set([...waiting.values()].flat())
  return { pairs, rest: entries.filter((entry) => left.has(entry)) }
}

/**
 * Dynamic programming over subsets. most[mask] is the largest number of zero-sum prefixes seen while
 * adding the people in `mask` one at a time. For the full set that equals the largest number of
 * disjoint zero-sum sets, and walking back through `last` recovers them.
 */
function zeroSumGroups(entries: Entry[]): Entry[][] {
  const size = 1 << entries.length
  const total = new Float64Array(size)
  const most = new Uint8Array(size)
  const last = new Uint8Array(size)

  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask)
    total[mask] = (total[mask & (mask - 1)] ?? 0) + (entries[low]?.amount ?? 0)
    let best = -1
    for (let i = low; i < entries.length; i++) {
      if (!(mask & (1 << i))) continue
      const count = most[mask ^ (1 << i)] ?? 0
      if (count > best) {
        best = count
        last[mask] = i
      }
    }
    most[mask] = best + (total[mask] === 0 ? 1 : 0)
  }

  const groups: Entry[][] = []
  let current: Entry[] = []
  for (let mask = size - 1; mask > 0; ) {
    if (total[mask] === 0 && current.length > 0) {
      groups.push(current)
      current = []
    }
    const index = last[mask] ?? 0
    const entry = entries[index]
    if (entry) current.push(entry)
    mask ^= 1 << index
  }
  if (current.length > 0) groups.push(current)
  return groups
}

/** Largest debtor pays largest creditor. Each transfer clears at least one person, the last clears two. */
export function greedy(entries: Entry[]): Transfer[] {
  const creditors = entries.filter((entry) => entry.amount > 0).map((entry) => ({ ...entry }))
  const debtors = entries.filter((entry) => entry.amount < 0).map(({ id, amount }) => ({ id, amount: -amount }))
  const bySize = (a: Entry, b: Entry) => b.amount - a.amount || (a.id < b.id ? -1 : 1)
  const transfers: Transfer[] = []
  while (true) {
    const to = creditors.sort(bySize)[0]
    const from = debtors.sort(bySize)[0]
    if (!to || !from) return transfers
    const amount = Math.min(to.amount, from.amount)
    transfers.push({ fromId: from.id, toId: to.id, amount })
    to.amount -= amount
    from.amount -= amount
    if (to.amount === 0) creditors.shift()
    if (from.amount === 0) debtors.shift()
  }
}
