'use client'

import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { newId } from '@/client/new-id'
import { today } from '@/client/today'
import { guessCategory } from '@/core/guess-category'
import { CATEGORIES, type Category, type Expense } from '@/core/model'
import { formatNumber, formatVnd, sum } from '@/core/money'
import { parseAmount } from '@/core/parse-amount'
import { MAX_PARTS, SPLIT_MODES, type SplitInput, type SplitMode, split } from '@/core/split'
import { AmountInput } from './AmountInput'
import { CATEGORY_ICONS } from './category-icons'
import type { SheetContext } from './GroupScreen'
import { Avatar, Button, Field, IconButton, Sheet } from './ui'

interface Props extends SheetContext {
  expense?: Expense
  onClose: () => void
  onRemove: (expense: Expense) => void
}

export function ExpenseSheet({ group, me, change, problem, expense, onClose, onRemove }: Props) {
  const t = useMessages()
  // Everyone can open an expense to see how it was split. Changing it takes a name and open books.
  const readOnly = !me || group.closedAt !== null
  // Chosen here, not on the server, so that a retry after a lost reply cannot add the expense twice.
  const [id] = useState(() => expense?.id ?? newId())
  const [amountText, setAmountText] = useState(expense ? formatNumber(expense.amount) : '')
  const [title, setTitle] = useState(expense?.title ?? '')
  const [chosenCategory, setCategory] = useState<Category | null>(expense?.category ?? null)
  const [payerId, setPayerId] = useState(expense?.payerId ?? me?.id ?? '')
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? today())
  const [mode, setMode] = useState<SplitMode>(expense?.mode ?? 'equal')
  // Someone who has left only appears in the expenses they were already part of.
  const [members] = useState(() =>
    group.members.filter(
      (member) =>
        !member.left || expense?.payerId === member.id || expense?.shares.some((share) => share.memberId === member.id),
    ),
  )
  const [included, setIncluded] = useState(
    () => new Set(expense ? expense.shares.map((share) => share.memberId) : members.map((member) => member.id)),
  )
  const stored = (wanted: SplitMode) => (expense?.mode === wanted ? expense.shares : [])
  const [parts, setParts] = useState(() => new Map(stored('shares').map((share) => [share.memberId, share.value])))
  const [exact, setExact] = useState(
    () => new Map(stored('exact').map((share) => [share.memberId, formatNumber(share.value)])),
  )
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  const category = chosenCategory ?? guessCategory(title) ?? 'food'
  const amount = parseAmount(amountText)
  const people = members.filter((member) => included.has(member.id))
  const inputs: SplitInput[] =
    mode === 'exact'
      ? people.flatMap(({ id: memberId }) => {
          const value = parseAmount(exact.get(memberId) ?? '')
          return value === null ? [] : [{ memberId, value }]
        })
      : people.map(({ id: memberId }) => ({ memberId, value: mode === 'shares' ? (parts.get(memberId) ?? 1) : 1 }))
  const left = (amount ?? 0) - sum(inputs.map((input) => input.value))
  const ready = amount !== null && inputs.length > 0 && (mode !== 'exact' || left === 0)
  // The same function runs on the server, so what is previewed here is what gets saved.
  const owed = new Map(ready ? split(amount, mode, inputs, id).map((share) => [share.memberId, share.owed]) : [])

  function toggle(memberId: string) {
    const next = new Set(included)
    if (!next.delete(memberId)) next.add(memberId)
    setIncluded(next)
  }

  function splitRest() {
    const empty = people.filter((member) => !exact.get(member.id)?.trim())
    const shares = split(
      left,
      'equal',
      empty.map((member) => ({ memberId: member.id, value: 1 })),
      id,
    )
    setExact(new Map([...exact, ...shares.map((share) => [share.memberId, formatNumber(share.owed)] as const)]))
  }
  const canSplitRest =
    mode === 'exact' && left > 0 && people.some((member) => !exact.get(member.id)?.trim()) && !readOnly

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    const saved = await change((api, actorId) => {
      const body = { actorId, title: title.trim(), category, amount, payerId, mode, spentOn, shares: inputs }
      return expense ? api.editExpense(id, { ...body, version: expense.version }) : api.addExpense({ ...body, id })
    })
    if (saved) onClose()
    else setBusy(false)
  }

  return (
    <Sheet
      title={readOnly ? t.viewExpense : expense ? t.editExpense : t.addExpense}
      onClose={onClose}
      unsaved={touched}
      problem={problem}
    >
      <form className="sheet-body" onSubmit={submit} onChange={() => setTouched(true)}>
        {/* One switch for every control inside. */}
        <fieldset className="sheet-fields" disabled={readOnly}>
          <AmountInput text={amountText} onText={setAmountText} autoFocus={!expense} />
          <Field label={t.whatFor}>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t.whatForHint}
              required
              maxLength={80}
              autoComplete="off"
            />
          </Field>

          <fieldset>
            <legend>{t.category}</legend>
            <div className="choices">
              {CATEGORIES.map((name) => {
                const Icon = CATEGORY_ICONS[name]
                return (
                  <label key={name} className="chip">
                    <input
                      type="radio"
                      name="category"
                      checked={category === name}
                      onChange={() => setCategory(name)}
                    />
                    <Icon size={16} aria-hidden />
                    {t.categories[name]}
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="two">
            <Field label={t.payer}>
              <select value={payerId} onChange={(event) => setPayerId(event.target.value)}>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.id === me?.id ? `${member.name} (${t.you})` : member.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t.date}>
              <input type="date" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} required />
            </Field>
          </div>

          <fieldset>
            <legend>{t.splitHow}</legend>
            <div className="segments">
              {SPLIT_MODES.map((name) => (
                <label key={name}>
                  <input type="radio" name="mode" checked={mode === name} onChange={() => setMode(name)} />
                  {t.modes[name]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t.splitFor}</legend>
            <ul className="split">
              {members.map((member) => {
                const on = included.has(member.id)
                const count = parts.get(member.id) ?? 1
                return (
                  <li key={member.id} className={on ? '' : 'is-off'}>
                    <label className="split-who">
                      <input type="checkbox" checked={on} onChange={() => toggle(member.id)} />
                      <span className="tick" aria-hidden>
                        <Check size={14} />
                      </span>
                      <Avatar name={member.name} color={member.color} />
                      {member.name}
                    </label>
                    {on && mode === 'shares' && (
                      <span className="stepper">
                        <IconButton
                          label={`${t.fewer}: ${member.name}`}
                          disabled={count <= 1}
                          onClick={() => setParts(new Map(parts).set(member.id, count - 1))}
                        >
                          <Minus size={16} />
                        </IconButton>
                        <output aria-label={t.partsOf(member.name)}>{count}</output>
                        <IconButton
                          label={`${t.more}: ${member.name}`}
                          disabled={count >= MAX_PARTS}
                          onClick={() => setParts(new Map(parts).set(member.id, count + 1))}
                        >
                          <Plus size={16} />
                        </IconButton>
                      </span>
                    )}
                    {on && mode === 'exact' ? (
                      <input
                        className="split-exact"
                        aria-label={t.amountOf(member.name)}
                        value={exact.get(member.id) ?? ''}
                        onChange={(event) => setExact(new Map(exact).set(member.id, event.target.value))}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                      />
                    ) : (
                      on && <span className="split-owed">{formatVnd(owed.get(member.id) ?? 0)}</span>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="split-note" aria-live="polite">
              {people.length === 0
                ? t.nobody
                : mode !== 'exact'
                  ? t.oddDong
                  : amount === null
                    ? null
                    : left > 0
                      ? t.leftToSplit(formatVnd(left))
                      : left < 0
                        ? t.tooMuch(formatVnd(-left))
                        : t.exactDone}
              {canSplitRest && (
                <button type="button" className="link" onClick={splitRest}>
                  {t.splitRest}
                </button>
              )}
              {!readOnly && members.length > 3 && (
                <button
                  type="button"
                  className="link"
                  onClick={() => setIncluded(new Set(people.length ? [] : members.map((member) => member.id)))}
                >
                  {people.length ? t.pickNone : t.pickAll}
                </button>
              )}
            </p>
          </fieldset>
        </fieldset>

        <footer className="sheet-foot">
          {readOnly ? (
            <p className="fine">{group.closedAt ? t.closedHint : t.viewOnlyHint}</p>
          ) : (
            <>
              {expense && (
                <Button kind="quiet" onClick={() => onRemove(expense)}>
                  <Trash2 size={18} />
                  {t.remove}
                </Button>
              )}
              <Button type="submit" kind="main" disabled={!ready || busy}>
                {t.save}
              </Button>
            </>
          )}
        </footer>
      </form>
    </Sheet>
  )
}
