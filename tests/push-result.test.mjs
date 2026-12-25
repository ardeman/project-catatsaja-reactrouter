// What the log keeps of a push (`functions/src/push-result.ts`): counts and
// error codes, nothing about who or what it was for.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { pushResult } from '../functions/src/push-result.ts'

describe('push result log', () => {
  test('counts what was accepted and refused, by error code', () => {
    const gone = {
      success: false,
      error: { code: 'messaging/registration-token-not-registered' },
    }
    assert.deepEqual(pushResult('medicine', [{ success: true }, gone, gone]), {
      kind: 'medicine',
      devices: 3,
      sent: 1,
      failed: 2,
      errors: { 'messaging/registration-token-not-registered': 2 },
    })
  })

  test('says when no device was there to send to', () => {
    assert.deepEqual(pushResult('invitation', []), {
      kind: 'invitation',
      devices: 0,
      sent: 0,
      failed: 0,
      errors: {},
    })
  })

  test('keeps no message, token or other text', () => {
    const logged = JSON.stringify(
      pushResult('task', [
        { success: true, messageId: 'projects/x/messages/secret' },
        {
          success: false,
          error: { code: 'messaging/internal-error', message: 'token secret' },
        },
        { success: false, error: { code: 'my secret note' } },
        { success: false },
      ]),
    )
    assert.doesNotMatch(logged, /secret/)
    assert.match(logged, /"unknown":2/)
  })
})
