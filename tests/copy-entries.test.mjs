// Tests for copying entries to another book:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { copyEntries, needsBookRate } from '../app/lib/utils/copy-entries.ts'

const entry = (overrides = {}) => ({
  id: 'lunch',
  date: '2026-10-05',
  type: 'expense',
  category: 'fnb',
  description: 'Lunch',
  quantity: 2,
  amount: 50_000,
  currency: { code: 'IDR', symbol: 'Rp', maximumFractionDigits: 0 },
  rate: 1,
  ...overrides,
})

const copy = (item, options = {}) =>
  copyEntries([item], {
    currency: 'IDR',
    bookRate: 1,
    newId: () => 'copy',
    ...options,
  })[0]

describe('copying entries', () => {
  test('keeps everything but the id, the links to its book and the amount history', () => {
    const original = entry({
      goal: 'holiday',
      account: 'cash',
      amounts: [{ amount: 1 }],
    })
    assert.deepEqual(copy(original), entry({ id: 'copy' }))
    assert.equal(original.goal, 'holiday', 'the original is untouched')
  })

  test('takes the given date', () => {
    assert.equal(copy(entry(), { date: '2026-12-28' }).date, '2026-12-28')
  })

  test("values entries in the other book's currency", () => {
    const usd = { currency: 'USD', bookRate: 0.0000625 }
    assert.equal(copy(entry(), usd).rate, 0.0000625)
    const dollars = entry({ currency: { code: 'USD' }, rate: 16_000 })
    assert.equal(copy(dollars, usd).rate, 1)
    const euros = entry({ currency: { code: 'EUR' }, rate: 18_000 })
    assert.equal(copy(euros, usd).rate, 1.125)
    assert.equal(copy(euros).rate, 18_000)
  })

  test('asks for a rate only when one is used', () => {
    assert.equal(needsBookRate([entry()], 'IDR', 'IDR'), false)
    assert.equal(needsBookRate([entry()], 'IDR', 'USD'), true)
    assert.equal(
      needsBookRate([entry({ currency: { code: 'USD' } })], 'IDR', 'USD'),
      false,
    )
  })
})
