// Waiting for the server when saving a new item
// (`app/lib/utils/confirmed-soon.ts`): briefly online, not at all offline.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { confirmedSoon } from '../app/lib/utils/confirmed-soon.ts'

const never = new Promise(() => {})

describe('waiting for the server to confirm a save', () => {
  test('says when the server confirmed it', async () => {
    assert.equal(
      await confirmedSoon(Promise.resolve(), { isOnline: true }),
      true,
    )
  })

  test('passes on a refusal', async () => {
    await assert.rejects(
      confirmedSoon(Promise.reject(new Error('permission-denied')), {
        isOnline: true,
      }),
      /permission-denied/,
    )
  })

  test('goes on without an answer', async () => {
    const options = { isOnline: true, patience: 20 }
    assert.equal(await confirmedSoon(never, options), false)
  })

  test("doesn't wait while the browser is offline", async () => {
    const start = Date.now()
    assert.equal(await confirmedSoon(never, { isOnline: false }), false)
    assert.ok(Date.now() - start < 1000)
  })
})
