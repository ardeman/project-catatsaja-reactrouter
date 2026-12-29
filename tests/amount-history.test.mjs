// Tests for the history of an entry's amounts:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  hasAmountHistory,
  maximumAmounts,
  recordAmount as record,
} from '../app/lib/utils/amount-history.ts'
import { formatExpression } from '../app/lib/utils/math-expression.ts'

const currency = { code: 'IDR', symbol: 'Rp', maximumFractionDigits: 0 }
const usd = { code: 'USD', symbol: '$', maximumFractionDigits: 2 }

// In a rupiah book, with rate 1 unless given.
const recordAmount = (previous, next) =>
  record(previous && { rate: 1, ...previous }, { rate: 1, ...next }, currency)

describe('an entry’s amounts', () => {
  test('a new entry starts with its amount and calculation', () => {
    assert.deepEqual(recordAmount(undefined, { amount: 5, currency, at: 1 }), [
      { amount: 5, currency, at: 1 },
    ])
    assert.deepEqual(
      recordAmount(undefined, {
        amount: 5,
        currency,
        at: 1,
        expression: '2+3',
      }),
      [{ amount: 5, currency, at: 1, expression: '2+3' }],
    )
  })

  test('a change is added after the earlier amounts', () => {
    const amounts = [{ amount: 5, currency, at: 1 }]
    assert.deepEqual(
      recordAmount(
        { amount: 5, currency, amounts },
        { amount: 8, currency, at: 2, expression: '5+3' },
      ),
      [...amounts, { amount: 8, currency, at: 2, expression: '5+3' }],
    )
    assert.equal(amounts.length, 1, 'the stored history is untouched')
  })

  test('an amount from before histories is kept, without a time', () => {
    assert.deepEqual(
      recordAmount({ amount: 5, currency }, { amount: 8, currency, at: 2 }),
      [
        { amount: 5, currency },
        { amount: 8, currency, at: 2 },
      ],
    )
  })

  test('saving the same amount again adds nothing', () => {
    const amounts = [{ amount: 5, currency, at: 1, expression: '2+3' }]
    const entry = { amount: 5, currency, amounts }
    const same = { amount: 5, currency, at: 2 }
    assert.equal(recordAmount(entry, same), amounts)
    assert.equal(recordAmount(entry, { ...same, expression: '2+3' }), amounts)
    assert.equal(recordAmount({ amount: 5, currency }, same), undefined)
  })

  test('another calculation or currency counts as a change', () => {
    const amounts = [{ amount: 5, currency, at: 1 }]
    const entry = { amount: 5, currency, amounts }
    assert.equal(
      recordAmount(entry, { amount: 5, currency, at: 2, expression: '1+4' })
        .length,
      2,
    )
    assert.equal(
      recordAmount(entry, { amount: 5, currency: usd, at: 2 }).length,
      2,
    )
  })

  test('keeps the rate of a foreign amount, and a change of only the rate', () => {
    const entry = { amount: 15, currency: usd, rate: 16_000 }
    const first = recordAmount(undefined, { ...entry, at: 1 })
    assert.deepEqual(first, [{ ...entry, at: 1 }])
    const saved = { ...entry, amounts: first }
    assert.equal(recordAmount(saved, { ...entry, at: 2 }), first)
    assert.deepEqual(recordAmount(saved, { ...entry, rate: 16_500, at: 2 }), [
      ...first,
      { ...entry, rate: 16_500, at: 2 },
    ])
    // From before histories, and back to the book's own currency.
    assert.deepEqual(recordAmount(entry, { amount: 9, currency, at: 2 }), [
      entry,
      { amount: 9, currency, at: 2 },
    ])
  })

  test('keeps the calculations typed for a foreign rate and total', () => {
    const entry = { amount: 10, currency: usd, rate: 16_000 }
    const typed = {
      ...entry,
      at: 1,
      rateExpression: '15000+1000',
      totalExpression: '200000-40000',
    }
    const first = recordAmount(undefined, typed)
    assert.deepEqual(first, [typed])
    assert.equal(hasAmountHistory(first), true)
    const saved = { ...entry, amounts: first }
    assert.equal(recordAmount(saved, { ...typed, at: 2 }), first)
    assert.equal(
      recordAmount(saved, { ...typed, rateExpression: '8000*2' }).length,
      2,
    )
    assert.equal(
      recordAmount(saved, { ...typed, totalExpression: '80000*2' }).length,
      2,
    )
  })

  test('keeps the first amount and the newest ones', () => {
    let entry
    for (let amount = 1; amount <= maximumAmounts + 5; amount++) {
      const amounts = recordAmount(entry, { amount, currency, at: amount })
      entry = { amount, currency, amounts }
    }
    assert.equal(entry.amounts.length, maximumAmounts)
    assert.equal(entry.amounts[0].amount, 1)
    assert.equal(entry.amounts[1].amount, 7)
    assert.equal(entry.amounts.at(-1).amount, maximumAmounts + 5)
  })

  test('is worth showing once changed or calculated', () => {
    const plain = { amount: 5, currency, at: 1 }
    assert.equal(hasAmountHistory(), false)
    assert.equal(hasAmountHistory([plain]), false)
    assert.equal(hasAmountHistory([{ ...plain, expression: '2+3' }]), true)
    assert.equal(hasAmountHistory([plain, plain]), true)
  })
})

test('a calculation is shown with the reader’s separators', () => {
  assert.equal(formatExpression('10000*2-1.5', '.', ','), '10.000×2−1,5')
})
