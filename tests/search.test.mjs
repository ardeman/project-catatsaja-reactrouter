// Tests for the word search shared by pickers:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { matchesWords } from '../app/lib/utils/search.ts'

describe('matching words', () => {
  test('finds the start of any word, ignoring case and order', () => {
    assert.ok(matchesWords('red car, drive', 'CAR'))
    assert.ok(matchesWords('red car, drive', 'dri red'))
    assert.ok(matchesWords('🚗 car mobil', '🚗'))
  })

  test('does not match inside a word, or when one word is missing', () => {
    assert.ok(!matchesWords('scared, shocked', 'car'))
    assert.ok(!matchesWords('red car, drive', 'red bus'))
  })

  test('an empty query matches anything', () => {
    assert.ok(matchesWords('red car', ''))
    assert.ok(matchesWords('red car', '  '))
  })
})
