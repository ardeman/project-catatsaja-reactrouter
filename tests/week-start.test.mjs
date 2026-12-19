import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  readWeekStart,
  weekStartsOn,
} from '../app/lib/utils/week-start.ts'

test('a saved week start wins, and anything else follows the language', () => {
  assert.equal(readWeekStart('sunday', 'id'), 'sunday')
  assert.equal(readWeekStart('monday', 'en'), 'monday')
  assert.equal(readWeekStart(undefined, 'id'), 'monday')
  assert.equal(readWeekStart(undefined, 'en'), 'sunday')
  assert.equal(readWeekStart('friday', 'id'), 'monday')
  assert.equal(weekStartsOn('sunday'), 0)
  assert.equal(weekStartsOn('monday'), 1)
})
