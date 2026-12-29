/**
 * Compares the exact settlement plan with the usual greedy one on random groups, and times the
 * exact search. Run with: npm run bench
 */
import { greedy, settle } from '../src/core/settle.ts'

const RUNS = 2000

// mulberry32, so that every run of this script sees the same groups
let state = 2603
function random(): number {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** As many expenses as people, each shared by a random part of the group. `step` is what shares are rounded to. */
function group(people: number, step: number): Map<string, number> {
  const balance = Array.from({ length: people }, () => 0)
  for (let i = 0; i < people; i++) {
    const sharing = balance.map((_, index) => index).filter(() => random() < 0.5)
    if (sharing.length === 0) continue
    const each = step * Math.ceil((random() * 100_000) / step)
    const payer = Math.floor(random() * people)
    balance[payer] = (balance[payer] ?? 0) + each * sharing.length
    for (const index of sharing) balance[index] = (balance[index] ?? 0) - each
  }
  return new Map(balance.map((amount, index) => [`m${index}`, amount]))
}

for (const step of [10_000, 1]) {
  const rows = []
  for (const people of [4, 6, 8, 10, 12]) {
    let greedyTotal = 0
    let exactTotal = 0
    let improved = 0
    for (let run = 0; run < RUNS; run++) {
      const balances = group(people, step)
      const simple = greedy([...balances].map(([id, amount]) => ({ id, amount }))).length
      const exact = settle(balances).transfers.length
      greedyTotal += simple
      exactTotal += exact
      if (exact < simple) improved++
    }
    rows.push({
      people,
      'greedy, average transfers': (greedyTotal / RUNS).toFixed(2),
      'exact, average transfers': (exactTotal / RUNS).toFixed(2),
      'groups improved': `${((100 * improved) / RUNS).toFixed(1)}%`,
    })
  }
  console.log(`Shares are multiples of ${step} đồng`)
  console.table(rows)
}

const timings = []
for (const people of [12, 14, 16, 18, 20]) {
  // Distinct amounts with the same sign cannot be paired up early, so this is the slowest case.
  const values = Array.from({ length: people - 1 }, (_, index) => 1000 + index * 7)
  const balances = new Map(values.map((amount, index) => [`m${index}`, amount]))
  balances.set('last', -values.reduce((a, b) => a + b, 0))
  const samples = Array.from({ length: 7 }, () => {
    const start = performance.now()
    settle(balances, 20)
    return performance.now() - start
  }).sort((a, b) => a - b)
  timings.push({ people, 'median ms': samples[3]?.toFixed(1) })
}
console.table(timings)
