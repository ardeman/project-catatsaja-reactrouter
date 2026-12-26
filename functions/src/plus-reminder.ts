import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'

import { SITE, TEmail } from './email.js'
import { plusEndingText } from './text.js'

// Plus never renews by itself, so whoever bought it gets one email in its
// last week. `plusReminders/{uid}` keeps the end date already written about:
// buying more moves the end, which allows a new email for the new date.
const NOTICE_MS = 7 * 24 * 60 * 60 * 1000
type TSend = (email: TEmail) => Promise<boolean>

const CONTACT = 'mail@ardeman.com'

// Trials, invite rewards and Plus given by staff get no email: only someone
// with an order that wasn't refunded.
const hasBought = async (uid: string) => {
  const orders = await getFirestore()
    .collection('plusDeliveries')
    .where('uid', '==', uid)
    .get()
  return orders.docs.some((order) => !order.get('refundedAt'))
}

const remind = async (
  uid: string,
  language: unknown,
  endsAt: Timestamp,
  didSend: TSend,
) => {
  const database = getFirestore()
  const reference = database.doc(`plusReminders/${uid}`)
  const isWritten = (snapshot: FirebaseFirestore.DocumentSnapshot) =>
    (snapshot.get('endsAt') as Timestamp | undefined)?.isEqual(endsAt) ?? false
  if (isWritten(await reference.get()) || !(await hasBought(uid))) return
  const { email, disabled } = await getAuth().getUser(uid)
  if (!email || disabled) return

  // Taken before sending, so two runs at once can't both send.
  const isTaken = await database.runTransaction(async (transaction) => {
    if (isWritten(await transaction.get(reference))) return false
    transaction.set(reference, { endsAt, sentAt: Timestamp.now() })
    return true
  })
  if (!isTaken) return
  const words = plusEndingText(
    language === 'id' ? 'id' : 'en',
    endsAt.toDate(),
    `${SITE}/`,
  )
  // Not sent: tomorrow's run tries again.
  if (!(await didSend({ to: email, replyTo: CONTACT, ...words })))
    await reference.delete()
}

export const remindPlusEnding = async (didSend: TSend, now = Date.now()) => {
  const ending = await getFirestore()
    .collection('users')
    .where('planEndsAt', '>', Timestamp.fromMillis(now))
    .where('planEndsAt', '<=', Timestamp.fromMillis(now + NOTICE_MS))
    .select('plan', 'plusTrial', 'planEndsAt', 'language')
    .get()
  for (const profile of ending.docs) {
    if (profile.get('plan') !== 'plus' || profile.get('plusTrial')) continue
    try {
      await remind(
        profile.id,
        profile.get('language'),
        profile.get('planEndsAt') as Timestamp,
        didSend,
      )
    } catch (error) {
      logger.error('Plus reminder failed', profile.id, error)
    }
  }
}
