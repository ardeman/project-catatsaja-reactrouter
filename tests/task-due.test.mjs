// Tests for task due dates:
//   pnpm test:unit
// Plain Node (it runs the TypeScript directly): no emulators, no browser.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  dueAt,
  isTaskDue,
  toStoredTaskContent,
} from '../app/lib/utils/task-due.ts'

describe('task due dates', () => {
  test('stores a due date with its time and id, and drops empty items', () => {
    assert.deepEqual(
      toStoredTaskContent([
        {
          checked: false,
          item: 'Pay rent',
          due: '2026-12-21',
          id: 'rent',
        },
        { checked: false, item: '  ' },
        { checked: true, item: 'Done', due: 'not-a-date' },
      ]),
      [
        {
          checked: false,
          item: 'Pay rent',
          due: '2026-12-21',
          time: '09:00',
          id: 'rent',
        },
        { checked: true, item: 'Done' },
      ],
    )
  })

  test('an unchecked item is due once its moment has come', () => {
    const item = {
      checked: false,
      item: 'Pay rent',
      due: '2026-12-21',
      time: '09:00',
    }
    assert.equal(isTaskDue(item, '2026-12-20', '10:00'), false)
    assert.equal(isTaskDue(item, '2026-12-21', '08:59'), false)
    assert.equal(isTaskDue(item, '2026-12-21', '09:00'), true)
    assert.equal(isTaskDue(item, '2026-12-22', '08:00'), true)
    assert.equal(
      isTaskDue({ ...item, checked: true }, '2026-12-22', '08:00'),
      false,
    )
    assert.equal(dueAt(item), new Date('2026-12-21T09:00:00').getTime())
  })
})
