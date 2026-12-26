import { getAuth, UserRecord } from 'firebase-admin/auth'
import {
  DocumentSnapshot,
  FieldPath,
  FieldValue,
  getFirestore,
  Query,
  Timestamp,
} from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { HttpsError, onCall } from 'firebase-functions/v2/https'

// Deleting one's own account, with everything in it. Item content is never
// read. Kept: payment records (`plusDeliveries`, `referralShares`) and what
// staff did (`staffAudit`), which hold an account id and no content.

const collections = ['notes', 'tasks', 'finances', 'healthLogs'] as const

// How long after signing in again the account may be deleted.
const RECENT_SIGN_IN_S = 10 * 60
// How long a signed-in device can still write after its account is gone.
const TOKEN_LIFE_MS = 60 * 60 * 1000

const isMissing = (error: unknown, code: unknown) =>
  (error as { code?: unknown }).code === code

const findUser = async (uid: string): Promise<UserRecord | undefined> => {
  try {
    return await getAuth().getUser(uid)
  } catch (error) {
    if (isMissing(error, 'auth/user-not-found')) return
    throw error
  }
}

// Takes someone out of an item that belongs to someone else, as leaving it
// or declining its invitation in the app would. Only lists they are in are
// written, so nothing new appears on the item, and `updatedAt` stays.
const leaveItem = async (item: DocumentSnapshot, uid: string) => {
  const changes: [FieldPath, FieldValue][] = []
  for (const path of [
    ['permissions', 'read'],
    ['permissions', 'write'],
    ['invites', 'read'],
    ['invites', 'write'],
    ['pinnedBy'],
    ['archivedBy'],
  ]) {
    const field = new FieldPath(...path)
    const people: unknown = item.get(field)
    if (Array.isArray(people) && people.includes(uid))
      changes.push([field, FieldValue.arrayRemove(uid)])
  }
  const key = new FieldPath('keys', uid)
  if (item.get(key) !== undefined) changes.push([key, FieldValue.delete()])
  const [first, ...rest] = changes
  if (!first) return
  try {
    await item.ref.update(first[0], first[1], ...rest.flat())
  } catch (error) {
    // Its owner deleted it meanwhile (gRPC NOT_FOUND).
    if (!isMissing(error, 5)) throw error
  }
}

// Every step can run again, so a failure midway is finished by a retry.
// The sign-in goes last: until then the person can retry themselves.
const removeAccount = async (uid: string) => {
  const database = getFirestore()
  const user = await findUser(uid)
  const email = user?.email?.toLowerCase()

  // Documents and what is under them.
  const removeAll = async (query: Query) => {
    const found = await query.select().get()
    for (const document of found.docs)
      await database.recursiveDelete(document.ref)
  }

  for (const name of collections) {
    const items = database.collection(name)
    await removeAll(items.where('owner', '==', uid))
    for (const list of ['permissions.read', 'invites.read']) {
      const shared = await items
        .where(list, 'array-contains', uid)
        .select('permissions', 'invites', 'pinnedBy', 'archivedBy', 'keys')
        .get()
      for (const item of shared.docs) await leaveItem(item, uid)
    }
  }

  const pendingInvites = database.collection('pendingInvites')
  await removeAll(pendingInvites.where('owner', '==', uid))
  if (email) await removeAll(pendingInvites.where('email', '==', email))
  await removeAll(database.collection('feedback').where('uid', '==', uid))
  await removeAll(database.collection('referralCodes').where('uid', '==', uid))
  await removeAll(database.collection('userLookup').where('uid', '==', uid))
  for (const field of ['to', 'from'])
    await removeAll(database.collection('pushMessages').where(field, '==', uid))

  const invited = await database
    .collection('users')
    .where('referredBy', '==', uid)
    .select()
    .get()
  for (const person of invited.docs)
    await person.ref.update({ referredBy: FieldValue.delete() })

  for (const path of [
    `aiUsage/${uid}`,
    `inviteEmailSenders/${uid}`,
    `referralRewards/${uid}`,
    `plusTrials/${uid}`,
    `plusReminders/${uid}`,
  ])
    await database.doc(path).delete()
  // With its currencies, keys, blocked people and devices.
  await database.recursiveDelete(database.doc(`users/${uid}`))

  if (user) await getAuth().deleteUser(uid)
}

export const deleteAccount = onCall(
  { timeoutSeconds: 540, memory: '512MiB' },
  async (request) => {
    if (!request.auth)
      throw new HttpsError('unauthenticated', 'Sign in required')
    const { uid, token } = request.auth
    if (Date.now() / 1000 - token.auth_time > RECENT_SIGN_IN_S)
      throw new HttpsError('unauthenticated', 'Sign in again')
    const database = getFirestore()
    // The site must not lose its owner by accident; an owner removes an
    // admin first.
    const staff = await database.doc(`staff/${uid}`).get()
    if (staff.exists)
      throw new HttpsError('failed-precondition', 'Staff account')

    await database
      .doc(`deletedAccounts/${uid}`)
      .set({ requestedAt: FieldValue.serverTimestamp() })
    await removeAccount(uid)
    return { ok: true }
  },
)

// Run daily (`purgeTrash`): goes over each deleted account once more when
// none of its devices can write any longer. It finishes a deletion that
// stopped midway, and removes a profile another open device put back.
export const finishDeletedAccounts = async () => {
  const cutoff = Timestamp.fromMillis(Date.now() - TOKEN_LIFE_MS)
  const requests = await getFirestore()
    .collection('deletedAccounts')
    .where('requestedAt', '<=', cutoff)
    .limit(50)
    .get()
  for (const request of requests.docs) {
    try {
      await removeAccount(request.id)
      await request.ref.delete()
    } catch (error) {
      logger.error('Account deletion failed', request.id, error)
    }
  }
}
