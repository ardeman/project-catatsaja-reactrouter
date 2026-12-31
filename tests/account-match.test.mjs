// Tests for matching a book's accounts in typed money notes:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  accountsFromTyped,
  matchAccount,
} from '../app/lib/utils/account-match.ts'

const accounts = [
  { id: 'cash', name: 'Tunai' },
  { id: 'gopay', name: 'GoPay' },
  { id: 'wallet', name: 'GoPay Wallet' },
]

describe('matching an account', () => {
  test('finds a name as its own word, ignoring case', () => {
    assert.equal(matchAccount('bensin 30rb tunai', accounts), 'cash')
    assert.equal(matchAccount('es teh 5rb GOPAY', accounts), 'gopay')
  })

  test('prefers the longer name', () => {
    assert.equal(matchAccount('kopi gopay wallet', accounts), 'wallet')
  })

  test('does not match a name inside another word', () => {
    assert.equal(matchAccount('tunaiku 10rb', accounts), undefined)
  })
})

describe('accounts from typed text', () => {
  test('matches each comma-separated part when the counts agree', () => {
    assert.deepEqual(
      accountsFromTyped(
        'bensin 30rb tunai, es teh 5rb gopay',
        ['Bensin', 'Es teh'],
        accounts,
      ),
      ['cash', 'gopay'],
    )
  })

  test('falls back to the description, then the whole note', () => {
    assert.deepEqual(
      accountsFromTyped('makan siang 45rb tunai', ['Makan siang'], accounts),
      ['cash'],
    )
    assert.deepEqual(accountsFromTyped('gaji 8jt', ['Gaji tunai'], accounts), [
      'cash',
    ])
  })
})
