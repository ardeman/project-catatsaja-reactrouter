// Tests for hiding amounts in this browser:
//   pnpm test:unit
// Plain Node: localStorage is stubbed.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

const store = new Map()
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => {
    store.set(key, String(value))
  },
}

const { readHideAmounts, writeHideAmounts } =
  await import('../app/lib/utils/hide-amounts.ts')

describe('hiding amounts', () => {
  test('starts off, then stays as written', () => {
    store.clear()
    assert.equal(readHideAmounts(), false)
    writeHideAmounts(true)
    assert.equal(readHideAmounts(), true)
    writeHideAmounts(false)
    assert.equal(readHideAmounts(), false)
  })
})
