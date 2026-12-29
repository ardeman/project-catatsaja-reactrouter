// Tests for the balances of accounts that entries are linked to:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  applyToAccounts,
  linkAccount,
  maximumBalanceRecords,
  moveBetweenAccounts,
  recordTyped,
} from '../app/lib/utils/account-entries.ts'

const entry = (overrides = {}) => ({
  id: 'parking',
  category: 'transport',
  description: 'Parking',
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
    assert.deepEqual(balances({ removed: [foreign] }, after), [1000, 5000])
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

describe('the history of an account’s balance', () => {
  const at = 1000
  const histories = (changes, list = accounts, digits = 0) =>
    applyToAccounts(list, changes, digits, at).map(({ history }) => history)

  test('entries added, changed and deleted are recorded', () => {
    const [cash, bank] = histories({ added: [entry()] })
    assert.deepEqual(cash, [
      {
        at,
        change: -100,
        balance: 900,
        cause: 'added',
        description: 'Parking',
      },
    ])
    assert.equal(bank, undefined, 'an untouched account gets no history')
    assert.deepEqual(
      histories({ removed: [entry()], added: [entry({ amount: 150 })] })[0],
      [
        {
          at,
          change: -50,
          balance: 950,
          cause: 'changed',
          description: 'Parking',
        },
      ],
    )
    assert.equal(histories({ removed: [entry()] })[0][0].cause, 'deleted')
  })

  test('a change that leaves the amount alone is not recorded', () => {
    const next = applyToAccounts(
      accounts,
      { removed: [entry()], added: [entry({ description: 'Toll' })] },
      0,
      at,
    )
    assert.equal(next[0], accounts[0])
  })

  test('an entry moved to another account shows on both', () => {
    const [cash, bank] = histories({
      removed: [entry()],
      added: [entry({ account: 'bank' })],
    })
    assert.deepEqual(
      [cash[0].cause, cash[0].change, bank[0].cause, bank[0].change],
      ['movedOut', 100, 'movedIn', -100],
    )
    // Linked for the first time, and no longer linked.
    const unlinked = entry({ account: undefined })
    assert.equal(
      histories({ removed: [unlinked], added: [entry()] })[0][0].cause,
      'movedIn',
    )
    assert.equal(
      histories({ removed: [entry()], added: [unlinked] })[0][0].cause,
      'movedOut',
    )
  })

  test('entries added together each get a row that adds up', () => {
    const [cash] = histories({
      added: [
        entry({ id: 'a' }),
        entry({ id: 'b', type: 'income', amount: 30, description: ' ' }),
      ],
    })
    assert.deepEqual(
      cash.map(({ balance }) => balance),
      [900, 930],
    )
    assert.equal(cash[1].category, 'transport')
    assert.ok(!('description' in cash[1]), 'no undefined or empty fields')
  })

  test('only the latest changes are kept', () => {
    let list = accounts
    for (let index = 0; index < maximumBalanceRecords + 5; index++)
      list = applyToAccounts(list, { added: [entry({ amount: 1 })] }, 0, index)
    const { history, balance } = list[0]
    assert.equal(history.length, maximumBalanceRecords)
    assert.equal(history[0].at, 5)
    assert.equal(history.at(-1).balance, balance)
  })

  test('money moved between accounts is recorded on both', () => {
    const next = moveBetweenAccounts(
      [{ id: 'cash', balance: null }, accounts[1]],
      { from: 'bank', to: 'cash', amount: 0.1 },
      2,
      at,
    )
    assert.deepEqual(next[0], {
      id: 'cash',
      balance: 0.1,
      history: [
        { at, change: 0.1, balance: 0.1, cause: 'received', account: 'bank' },
      ],
    })
    assert.deepEqual(next[1].history, [
      { at, change: -0.1, balance: 4999.9, cause: 'sent', account: 'cash' },
    ])
  })

  test('typing a balance is one change, however many keys it takes', () => {
    let account = accounts[0]
    let since
    const type = (text, time) => {
      const history = recordTyped(account, text, 0, { at: time, since })
      account = { ...account, balance: text, history }
      since = time
    }
    for (const [index, text] of ['', '2', '25', '250'].entries())
      type(text, index + 1)
    assert.deepEqual(account.history, [
      { at: 4, change: -750, balance: 250, cause: 'typed' },
    ])
    // Left and typed again: another change.
    since = undefined
    type('2505', 5)
    type('250', 6)
    assert.equal(account.history.length, 1, 'typed back: nothing changed')
    type('300', 7)
    assert.deepEqual(
      account.history.map(({ change }) => change),
      [-750, 50],
    )
  })
})
