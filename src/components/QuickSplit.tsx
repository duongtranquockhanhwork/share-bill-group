'use client'

import { Minus, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { useMessages } from '@/client/i18n'
import { MAX_MEMBERS } from '@/core/model'
import { formatVnd } from '@/core/money'
import { parseAmount } from '@/core/parse-amount'
import { RollingAmount } from '@/effects/RollingAmount'
import { AmountInput } from './AmountInput'
import { Note } from './Note'
import { IconButton } from './ui'

/** In the order of the palette in src/styles/base.css. */
const BANKNOTES = [500_000, 200_000, 100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000]

/** Which banknote comes closest, by ratio: 140k is nearer to 100k than to 200k. */
function nearestNote(amount: number): number {
  const distances = BANKNOTES.map((note) => Math.abs(Math.log(note / Math.max(amount, 1))))
  return distances.indexOf(Math.min(...distances))
}

/** One bill split equally, without a group. The note takes the colour of a real one of about the same value. */
export function QuickSplit() {
  const t = useMessages()
  const [text, setText] = useState('')
  const [people, setPeople] = useState(4)
  const labelId = useId()
  const total = parseAmount(text) ?? 0
  const each = Math.floor(total / people)
  const odd = total % people
  // The smallest banknotes in daily use are worth 1.000 ₫.
  const cash = Math.ceil(total / people / 1_000) * 1_000

  return (
    <section className="panel quick">
      <h2>{t.quickTitle}</h2>
      <AmountInput text={text} onText={setText} label={t.quickBill} />
      <div className="quick-people">
        <span id={labelId} className="field-label">
          {t.quickPeople}
        </span>
        <span className="stepper">
          <IconButton label={t.fewerPeople} disabled={people <= 2} onClick={() => setPeople(people - 1)}>
            <Minus size={18} />
          </IconButton>
          <output aria-labelledby={labelId}>{people}</output>
          <IconButton label={t.morePeople} disabled={people >= MAX_MEMBERS} onClick={() => setPeople(people + 1)}>
            <Plus size={18} />
          </IconButton>
        </span>
      </div>
      <Note token="quick" hue={nearestNote(each)}>
        <p className="note-total">
          <span>{t.quickEach}</span>
          <strong>
            <RollingAmount value={each} />
          </strong>
        </p>
      </Note>
      {total > 0 && (
        <p className="fine">
          {odd ? t.quickOdd(odd, formatVnd(total)) : t.quickEven(formatVnd(total))}
          {cash !== total / people && ` ${t.quickCash(formatVnd(cash), formatVnd(cash * people - total))}`}
        </p>
      )}
    </section>
  )
}
