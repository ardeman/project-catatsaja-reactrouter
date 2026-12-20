import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'

// New accounts get three days of Plus, once. The record in plusTrials keeps
// a deleted and recreated profile from starting another trial.
const TRIAL_MS = 3 * 24 * 60 * 60 * 1000

export const grantPlusTrial = onDocumentCreated(
  'users/{uid}',
  async (event) => {
    const uid = event.params.uid
    const database = getFirestore()
    const profile = database.doc(`users/${uid}`)
    const trial = database.doc(`plusTrials/${uid}`)

    await database.runTransaction(async (transaction) => {
      const [profileSnap, trialSnap] = await Promise.all([
        transaction.get(profile),
        transaction.get(trial),
      ])
      if (!profileSnap.exists || trialSnap.exists) return
      // A referral may already have added its days. The trial still adds
      // its own 3 days, on top of whatever end the account already has.
      const current = profileSnap.get('planEndsAt')
      const currentEnd =
        current instanceof Timestamp ? current.toMillis() : Date.now()
      const planEndsAt = Timestamp.fromMillis(
        Math.max(Date.now(), currentEnd) + TRIAL_MS,
      )
      transaction.set(trial, {
        grantedAt: FieldValue.serverTimestamp(),
        planEndsAt,
      })
      transaction.set(
        profile,
        { plan: 'plus', planEndsAt, plusTrial: true },
        { merge: true },
      )
    })
  },
)
