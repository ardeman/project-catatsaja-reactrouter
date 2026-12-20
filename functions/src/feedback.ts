import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import {
  CallableRequest,
  HttpsError,
  onCall,
} from 'firebase-functions/v2/https'

import { extendByDays } from './referral-math.js'

// In-app reports and suggestions. Screenshots are stored as compressed
// JPEG, readable by staff so a report can be judged. A valid report gives
// the sender 7 days of Plus, once.

const FEEDBACK_REWARD_DAYS = 7
const MAX_IMAGES = 5
const MAX_IMAGE_CHARS = 700_000
const MAX_OPEN = 8

const database = () => getFirestore()

const requireUser = (request: CallableRequest) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required')
  return request.auth.uid
}

const requireStaff = async (request: CallableRequest) => {
  const uid = requireUser(request)
  const staff = await database().doc(`staff/${uid}`).get()
  const role = staff.get('role')
  if (role !== 'owner' && role !== 'admin')
    throw new HttpsError('permission-denied', 'Staff only')
  return uid
}

const asText = (value: unknown, max: number) => {
  if (typeof value !== 'string') return
  const text = value.trim()
  if (text.length === 0 || text.length > max) return
  return text
}

const asImages = (value: unknown) => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_IMAGES)
    throw new HttpsError('invalid-argument', 'Too many images')
  return value.map((image) => {
    if (
      typeof image !== 'string' ||
      image.length === 0 ||
      image.length > MAX_IMAGE_CHARS
    )
      throw new HttpsError('invalid-argument', 'Image too large')
    if (!/^[A-Za-z0-9+/]+=*$/.test(image))
      throw new HttpsError('invalid-argument', 'Image unreadable')
    return image
  })
}

export const submitFeedback = onCall(async (request) => {
  const uid = requireUser(request)
  const body = (request.data ?? {}) as Record<string, unknown>
  const kind =
    body.kind === 'suggestion'
      ? 'suggestion'
      : body.kind === 'issue'
        ? 'issue'
        : undefined
  const title = asText(body.title, 120)
  const detail = asText(body.detail, 4000)
  if (!kind || !title || !detail)
    throw new HttpsError('invalid-argument', 'Report incomplete')
  const images = asImages(body.images)

  const open = await database()
    .collection('feedback')
    .where('uid', '==', uid)
    .where('status', '==', 'open')
    .limit(MAX_OPEN)
    .get()
  if (open.size >= MAX_OPEN)
    throw new HttpsError('resource-exhausted', 'Too many open reports')

  const reference = database().collection('feedback').doc()
  const batch = database().batch()
  batch.set(reference, {
    uid,
    kind,
    title,
    detail,
    status: 'open',
    imageCount: images.length,
    createdAt: FieldValue.serverTimestamp(),
  })
  for (const [index, data] of images.entries()) {
    batch.set(reference.collection('images').doc(String(index)), {
      data,
      contentType: 'image/jpeg',
    })
  }
  await batch.commit()
  return { id: reference.id }
})

export const reviewFeedback = onCall(async (request) => {
  const staffUid = await requireStaff(request)
  const body = (request.data ?? {}) as Record<string, unknown>
  const id = typeof body.id === 'string' ? body.id : ''
  if (!id || id.length > 128)
    throw new HttpsError('invalid-argument', 'Report required')
  const isValid = body.valid === true

  const reference = database().doc(`feedback/${id}`)
  await database().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference)
    if (!snapshot.exists) throw new HttpsError('not-found', 'Report missing')
    if (snapshot.get('status') !== 'open')
      throw new HttpsError('failed-precondition', 'Already reviewed')
    const uid = snapshot.get('uid')
    if (typeof uid !== 'string')
      throw new HttpsError('failed-precondition', 'Report missing')
    const isRewarded = isValid && snapshot.get('kind') === 'issue'
    const profileReference = database().doc(`users/${uid}`)
    // Firestore transactions read every document before the first write.
    const profile = isRewarded
      ? await transaction.get(profileReference)
      : undefined

    transaction.set(
      reference,
      {
        status: isValid ? 'valid' : 'declined',
        reviewedAt: FieldValue.serverTimestamp(),
        reviewedBy: staffUid,
        ...(isRewarded && { rewardDays: FEEDBACK_REWARD_DAYS }),
      },
      { merge: true },
    )

    if (!isRewarded || !profile?.exists) return
    const current = profile.get('planEndsAt')
    const ends = extendByDays(
      new Date(),
      current instanceof Timestamp ? current.toDate() : undefined,
      FEEDBACK_REWARD_DAYS,
    )
    transaction.set(
      profileReference,
      { plan: 'plus', planEndsAt: Timestamp.fromDate(ends) },
      { merge: true },
    )
  })
  return { ok: true }
})
