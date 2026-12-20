import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'

import { firestore } from '~/lib/configs/firestore'
import { functions } from '~/lib/configs/functions'

export type TFeedbackKind = 'issue' | 'suggestion'
type TFeedbackStatus = 'open' | 'valid' | 'declined'

export type TFeedbackReport = {
  id: string
  uid: string
  kind: TFeedbackKind
  title: string
  detail: string
  status: TFeedbackStatus
  imageCount: number
  rewardDays?: number
}

const call = async <TRequest, TResponse>(name: string, data: TRequest) => {
  if (!functions) throw new Error('feedback/unavailable')
  const result = await httpsCallable<TRequest, TResponse>(functions, name)(data)
  return result.data
}

export const submitFeedback = (report: {
  kind: TFeedbackKind
  title: string
  detail: string
  images: string[]
}) => call<typeof report, { id: string }>('submitFeedback', report)

export const reviewFeedback = (id: string, isValid: boolean) =>
  call<{ id: string; valid: boolean }, { ok: true }>('reviewFeedback', {
    id,
    valid: isValid,
  })

const asReport = (
  id: string,
  data: Record<string, unknown>,
): TFeedbackReport => ({
  id,
  uid: String(data.uid ?? ''),
  kind: data.kind === 'suggestion' ? 'suggestion' : 'issue',
  title: String(data.title ?? ''),
  detail: String(data.detail ?? ''),
  status:
    data.status === 'valid' || data.status === 'declined'
      ? data.status
      : 'open',
  imageCount: Number(data.imageCount) || 0,
  rewardDays: typeof data.rewardDays === 'number' ? data.rewardDays : undefined,
})

export const listMyFeedback = async (uid: string) => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  const snapshot = await getDocs(
    query(
      collection(firestore, 'feedback'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    ),
  )
  return snapshot.docs.map((document) => asReport(document.id, document.data()))
}

export const listOpenFeedback = async () => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  const snapshot = await getDocs(
    query(
      collection(firestore, 'feedback'),
      where('status', '==', 'open'),
      orderBy('createdAt', 'desc'),
      limit(40),
    ),
  )
  return snapshot.docs.map((document) => asReport(document.id, document.data()))
}

export const listFeedbackImages = async (id: string) => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  const snapshot = await getDocs(
    collection(firestore, 'feedback', id, 'images'),
  )
  return snapshot.docs
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map((document) => String(document.get('data') ?? ''))
    .filter(Boolean)
}
