import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import {
  CallableRequest,
  HttpsError,
  onCall,
} from 'firebase-functions/v2/https'

// Counts Gemini calls per account. The prompt and the answer are never stored.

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
  const feature = (request.data as { feature?: unknown } | undefined)?.feature
  if (typeof feature !== 'string' || !features.has(feature))
    throw new HttpsError('invalid-argument', 'Unknown AI feature')

  const now = new Date()
  const reference = getFirestore().doc(`aiUsage/${request.auth.uid}`)
  const dailyReference = getFirestore().doc(`aiUsageDaily/${dayOf(now)}`)
  const month = monthOf(now)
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
