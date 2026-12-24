import { logger } from 'firebase-functions'
import { HttpsError, onCall } from 'firebase-functions/v2/https'

import { toLogEntry } from './client-error.js'

// Errors in the app, also from people who aren't signed in, so App Check is
// what keeps others out (the emulator has none). Who sent it is not logged.
export const reportClientError = onCall(
  {
    enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== 'true',
    maxInstances: 1,
  },
  (request) => {
    const entry = toLogEntry(request.data)
    if (!entry) throw new HttpsError('invalid-argument', 'Report unreadable')
    // Not `logger.error`, which adds this function's own stack.
    logger.write(entry)
    return { ok: true }
  },
)
