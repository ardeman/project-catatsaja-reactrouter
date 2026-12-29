// Tests for the balances of accounts that entries are linked to:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  applyToAccounts,
  linkAccount,
} from '../app/lib/utils/account-entries.ts'

const entry = (overrides = {}) => ({
  type: 'expense',
  quantity: 1,
  amount: 100,
  rate: 1,
  account: 'cash',
  ...overrides,
})
const accounts = [
  { id: 'cash', name: 'Cash', balance: 1000 },
  { id: 'bank', name: 'Bank', balance: 5000 },
]
const balances = (changes, list = accounts, digits = 0) =>
  applyToAccounts(list, changes, digits).map(({ balance }) => balance)

describe('entries linked to an account', () => {
  test('an expense takes from its account and an income adds to it', () => {
    assert.deepEqual(balances({ added: [entry({ quantity: 2 })] }), [800, 5000])
    assert.deepEqual(
      balances({ added: [entry({ type: 'income', account: 'bank' })] }),
      [1000, 5100],
    )
    assert.equal(accounts[0].balance, 1000, 'the original is untouched')
  })

  test('a changed entry counts only the change, on both accounts', () => {
    const removed = [entry()]
    assert.deepEqual(
      balances({ removed, added: [entry({ amount: 150 })] }),
      [950, 5000],
    )
    assert.deepEqual(
      balances({ removed, added: [entry({ account: 'bank' })] }),
      [1100, 4900],
    )
    assert.deepEqual(
      balances({ removed, added: [entry({ type: 'income' })] }),
      [1200, 5000],
    )
  })

  test('counts in the book’s currency, and deleting gives back the same', () => {
    const foreign = entry({ amount: 3.33, rate: 16_123.45 })
    const after = applyToAccounts(accounts, { added: [foreign] }, 0)
    assert.equal(after[0].balance, 1000 - 53_691)
    assert.deepEqual(
      applyToAccounts(after, { removed: [foreign] }, 0),
      accounts,
    )
    assert.deepEqual(
      balances(
        { added: [entry({ amount: 0.1 })] },
        [{ id: 'cash', balance: 0.3 }],
        2,
      ),
      [0.2],
    )
  })

  test('leaves alone what no entry is linked to', () => {
    const changes = { added: [entry({ account: undefined })] }
    assert.deepEqual(balances(changes), [1000, 5000])
    assert.deepEqual(
      balances({ added: [entry({ account: 'gone' })] }),
      [1000, 5000],
    )
    assert.equal(
      applyToAccounts(accounts, { added: [entry()] }, 0)[1],
      accounts[1],
    )
  })

  test('a balance not entered yet counts as 0, and typed text as a number', () => {
    const list = [{ id: 'cash', balance: null }]
    assert.deepEqual(balances({ added: [entry()] }, list), [-100])
    assert.deepEqual(balances({}, list), [null])
    assert.deepEqual(
      balances({ added: [entry()] }, [{ id: 'cash', balance: '1500' }]),
      [1400],
    )
  })

  test('an entry without an account has no such key', () => {
    assert.equal('account' in linkAccount(entry()), false)
    assert.equal(linkAccount(entry(), 'bank').account, 'bank')
  })
})
