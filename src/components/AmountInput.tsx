'use client'

import { useMessages } from '@/client/i18n'
import { formatVnd, isAmount } from '@/core/money'
import { parseAmount } from '@/core/parse-amount'
import { Field } from './ui'

/** Prices here are nearly always in thousands, so a bare "120" gets one-tap offers for the likely meanings. */
function guesses(text: string): number[] {
  if (!/^\d{1,4}$/.test(text.trim())) return []
  const n = Number(text)
  return [n * 1_000, n * 10_000].filter(isAmount)
}

export function AmountInput({ text, onText }: { text: string; onText: (text: string) => void }) {
  const t = useMessages()
  const amount = parseAmount(text)
  const offers = guesses(text)
  return (
    <div className="amount">
      <Field
        label={t.amount}
        hint={amount === null ? t.amountHint : formatVnd(amount)}
        error={text.trim() && amount === null ? t.amountBad : null}
      >
        <input
          value={text}
          onChange={(event) => onText(event.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          required
        />
      </Field>
      {offers.length > 0 && (
        <div className="amount-offers">
          {offers.map((offer) => (
            <button key={offer} type="button" className="chip" onClick={() => onText(formatVnd(offer))}>
              {formatVnd(offer)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
