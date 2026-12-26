import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import {
  CallableRequest,
  HttpsError,
  onCall,
} from 'firebase-functions/v2/https'

import { aiUsesLeft } from './ai-limits.js'

// Counts Gemini calls per account, and says when a month's uses are gone. The
// prompt and the answer are never stored.

const features = new Set([
  'receipt',
  'entries',
  'dictation',
  'photoText',
  'note',
  'task',
])

const monthOf = (date: Date) => date.toISOString().slice(0, 7)
const dayOf = (date: Date) => date.toISOString().slice(0, 10)

export const recordAiUse = onCall(async (request: CallableRequest) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required')
  const data = request.data as
    { feature?: unknown; check?: unknown } | undefined
  const feature = data?.feature
  if (typeof feature !== 'string' || !features.has(feature))
    throw new HttpsError('invalid-argument', 'Unknown AI feature')

  const now = new Date()
  const reference = getFirestore().doc(`aiUsage/${request.auth.uid}`)
  const dailyReference = getFirestore().doc(`aiUsageDaily/${dayOf(now)}`)
  const month = monthOf(now)

  // Asked before each call to Gemini: refuses when no use is left, and counts
  // nothing, so a call that fails costs the person nothing.
  if (data?.check === true) {
    const [usage, profile] = await Promise.all([
      reference.get(),
      getFirestore().doc(`users/${request.auth.uid}`).get(),
    ])
    const used =
      usage.get('month') === month ? Number(usage.get('monthCount')) || 0 : 0
    const endsAt = profile.get('planEndsAt')
    const hasPlus =
      profile.get('plan') === 'plus' &&
      endsAt instanceof Timestamp &&
      endsAt.toDate() > now
    if (aiUsesLeft(used, hasPlus) === 0)
      throw new HttpsError('resource-exhausted', 'No AI uses left this month')
    return { ok: true }
  }

  await getFirestore().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference)
    const isSameMonth = snapshot.get('month') === month
    transaction.set(
      reference,
      {
        total: (Number(snapshot.get('total')) || 0) + 1,
        month,
        monthCount: isSameMonth
          ? (Number(snapshot.get('monthCount')) || 0) + 1
          : 1,
        lastUsedAt: FieldValue.serverTimestamp(),
        [feature]: (Number(snapshot.get(feature)) || 0) + 1,
      },
      { merge: true },
    )
    transaction.set(
      dailyReference,
      { count: FieldValue.increment(1) },
      { merge: true },
    )
  })
  return { ok: true }
})
