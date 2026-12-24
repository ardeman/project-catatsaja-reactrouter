import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { onSchedule } from 'firebase-functions/v2/scheduler'

import { finishDeletedAccounts } from './delete-account.js'

const trashMs = 30 * 24 * 60 * 60 * 1000
const collections = ['notes', 'tasks', 'finances', 'healthLogs'] as const

const removeItem = async (
  collection: (typeof collections)[number],
  id: string,
) => {
  const database = getFirestore()
  const reference = database.collection(collection).doc(id)
  if (['finances', 'healthLogs', 'tasks'].includes(collection)) {
    const children =
      collection === 'finances' ? ['months', 'pushSchedule'] : ['pushSchedule']
    const batch = database.batch()
    for (const child of children) {
      const nested = await reference.collection(child).get()
      for (const document of nested.docs) batch.delete(document.ref)
    }
    batch.delete(reference)
    await batch.commit()
    return
  }
  await reference.delete()
}

// Items left in the trash for 30 days are removed for good. The app also
// removes an expired item when its owner opens Trash. Deleted accounts are
// checked in the same daily run.
export const purgeTrash = onSchedule('every 24 hours', async () => {
  const cutoff = Timestamp.fromMillis(Date.now() - trashMs)
  const database = getFirestore()
  for (const collection of collections) {
    const snap = await database
      .collection(collection)
      .where('deletedAt', '<=', cutoff)
      .limit(200)
      .get()
    for (const document of snap.docs) {
      try {
        await removeItem(collection, document.id)
      } catch (error) {
        logger.error('Trash purge failed', document.ref.path, error)
      }
    }
  }
  await finishDeletedAccounts()
})
