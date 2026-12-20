import { randomInt } from 'node:crypto'

import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import {
  CallableRequest,
  HttpsError,
  onCall,
} from 'firebase-functions/v2/https'

import {
  CLAIM_WINDOW_MS,
  extendByDays,
  normalizeReferralCode,
  REFERRAL_DAYS,
  referralShare,
  REFUND_HOLD_MS,
  SHARE_PERCENT,
} from './referral-math.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const database = () => getFirestore()

const newCode = () =>
  Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')

const requireUser = (request: CallableRequest) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required')
  return request.auth.uid
}

const requireOwner = async (request: CallableRequest) => {
  const uid = requireUser(request)
  const staff = await database().doc(`staff/${uid}`).get()
  if (staff.get('role') !== 'owner')
    throw new HttpsError('permission-denied', 'Owner only')
  return uid
}

const asDate = (value: unknown) =>
  value instanceof Timestamp ? value.toDate() : undefined

// Gives this account a referral code, once.
export const ensureReferralCode = onCall(async (request) => {
  const uid = requireUser(request)
  const profile = database().doc(`users/${uid}`)
  const existing = await profile.get()
  if (!existing.exists)
    throw new HttpsError('failed-precondition', 'Profile missing')
  const saved = normalizeReferralCode(existing.get('referralCode'))
  if (saved) return { code: saved }

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newCode()
    const reference = database().doc(`referralCodes/${code}`)
    try {
      await database().runTransaction(async (transaction) => {
        const [profileSnap, codeSnap] = await Promise.all([
          transaction.get(profile),
          transaction.get(reference),
        ])
        const already = normalizeReferralCode(profileSnap.get('referralCode'))
        if (already) return
        if (codeSnap.exists) throw new Error('taken')
        transaction.set(reference, {
          uid,
          createdAt: FieldValue.serverTimestamp(),
        })
        transaction.set(profile, { referralCode: code }, { merge: true })
      })
      const again = await profile.get()
      const codeSaved = normalizeReferralCode(again.get('referralCode'))
      if (codeSaved) return { code: codeSaved }
    } catch (error) {
      if (error instanceof Error && error.message === 'taken') continue
      throw error
    }
  }
  throw new HttpsError('internal', 'Could not create a referral code')
})

const grantDays = (
  transaction: FirebaseFirestore.Transaction,
  profile: FirebaseFirestore.DocumentSnapshot,
  now: Date,
) => {
  const ends = extendByDays(
    now,
    asDate(profile.get('planEndsAt')),
    REFERRAL_DAYS,
  )
  transaction.set(
    profile.ref,
    { plan: 'plus', planEndsAt: Timestamp.fromDate(ends) },
    { merge: true },
  )
}

// Ties a new account to the person who invited it, then gives both 7 days
// of Plus once the new account's email is verified. Safe to call again.
export const claimReferral = onCall(async (request) => {
  const uid = requireUser(request)
  const authUser = await getAuth().getUser(uid)
  const profileReference = database().doc(`users/${uid}`)

  await database().runTransaction(async (transaction) => {
    const profile = await transaction.get(profileReference)
    if (!profile.exists)
      throw new HttpsError('failed-precondition', 'Profile missing')
    if (profile.get('referredBy') || profile.get('referralChecked')) return

    const created = asDate(profile.get('createdAt'))
    if (created && Date.now() - created.getTime() > CLAIM_WINDOW_MS) {
      transaction.set(
        profileReference,
        { referralChecked: true },
        { merge: true },
      )
      return
    }

    const code = normalizeReferralCode(profile.get('inviteCode'))
    if (!code) {
      transaction.set(
        profileReference,
        { referralChecked: true, inviteCode: FieldValue.delete() },
        { merge: true },
      )
      return
    }

    const codeSnap = await transaction.get(
      database().doc(`referralCodes/${code}`),
    )
    const referrer = codeSnap.get('uid')
    if (typeof referrer !== 'string' || referrer === uid) {
      transaction.set(
        profileReference,
        { referralChecked: true, inviteCode: FieldValue.delete() },
        { merge: true },
      )
      return
    }

    transaction.set(
      profileReference,
      {
        referredBy: referrer,
        referralChecked: true,
        inviteCode: FieldValue.delete(),
      },
      { merge: true },
    )
  })

  if (!authUser.emailVerified) return { waiting: true }

  const rewardReference = database().doc(`referralRewards/${uid}`)
  await database().runTransaction(async (transaction) => {
    const [profile, reward] = await Promise.all([
      transaction.get(profileReference),
      transaction.get(rewardReference),
    ])
    const referrer = profile.get('referredBy')
    if (typeof referrer !== 'string' || reward.exists) return
    const referrerReference = database().doc(`users/${referrer}`)
    const referrerSnap = await transaction.get(referrerReference)
    if (!referrerSnap.exists) return

    const now = new Date()
    grantDays(transaction, profile, now)
    grantDays(transaction, referrerSnap, now)
    transaction.set(rewardReference, {
      referrer,
      invitee: uid,
      days: REFERRAL_DAYS,
      grantedAt: FieldValue.serverTimestamp(),
    })
    transaction.set(
      profileReference,
      { referralRewardedAt: FieldValue.serverTimestamp() },
      { merge: true },
    )
  })

  return { waiting: false }
})

const shareStatus = (
  status: unknown,
  payableAt: Date | undefined,
  now: Date,
) => {
  if (status === 'paid' || status === 'void') return status
  return payableAt && payableAt <= now ? 'payable' : 'holding'
}

// Called after a Plus delivery. Records 20% for the referrer, once per order.
export const recordReferralShare = async (
  uid: string,
  orderId: string,
  months: number,
  paidAt: string,
) => {
  const priced = referralShare(months)
  if (!priced) return
  const profile = await database().doc(`users/${uid}`).get()
  const referrer = profile.get('referredBy')
  if (typeof referrer !== 'string' || referrer === uid) return

  const paid = new Date(paidAt)
  const paidTime = Number.isNaN(paid.getTime()) ? Date.now() : paid.getTime()
  const payableAt = new Date(paidTime + REFUND_HOLD_MS)
  const reference = database().doc(`referralShares/${orderId}`)
  await database().runTransaction(async (transaction) => {
    const existing = await transaction.get(reference)
    if (existing.exists) return
    transaction.set(reference, {
      referrer,
      buyer: uid,
      orderId,
      months,
      price: priced.price,
      share: priced.share,
      percent: SHARE_PERCENT,
      status: 'holding',
      paidAt: Timestamp.fromMillis(paidTime),
      payableAt: Timestamp.fromDate(payableAt),
      createdAt: FieldValue.serverTimestamp(),
    })
  })
}

export const myReferral = onCall(async (request) => {
  const uid = requireUser(request)
  const profile = await database().doc(`users/${uid}`).get()
  const code = normalizeReferralCode(profile.get('referralCode')) ?? null
  const [invitees, shares] = await Promise.all([
    database()
      .collection('users')
      .where('referredBy', '==', uid)
      .limit(50)
      .get(),
    database()
      .collection('referralShares')
      .where('referrer', '==', uid)
      .limit(50)
      .get(),
  ])
  const now = new Date()
  const people = invitees.docs.map((document) => ({
    name: String(document.get('displayName') || '').slice(0, 60),
    rewarded: document.get('referralRewardedAt') !== undefined,
  }))
  const earnings = shares.docs.map((document) => {
    const payableAt = asDate(document.get('payableAt'))
    return {
      orderId: document.id,
      months: Number(document.get('months')) || 0,
      share: Number(document.get('share')) || 0,
      status: shareStatus(document.get('status'), payableAt, now),
      payableAt: payableAt?.toISOString() ?? null,
    }
  })
  const sum = (status: string) =>
    earnings
      .filter((earning) => earning.status === status)
      .reduce((total, earning) => total + earning.share, 0)

  return {
    code,
    days: REFERRAL_DAYS,
    percent: SHARE_PERCENT,
    invited: people.length,
    rewarded: people.filter((person) => person.rewarded).length,
    people,
    earnings,
    holding: sum('holding'),
    payable: sum('payable'),
    paid: sum('paid'),
  }
})

export const staffReferralShares = onCall(async (request) => {
  await requireOwner(request)
  const snapshot = await database()
    .collection('referralShares')
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get()
  const now = new Date()
  const shares = await Promise.all(
    snapshot.docs.map(async (document) => {
      const referrer = String(document.get('referrer') ?? '')
      const buyer = String(document.get('buyer') ?? '')
      const [referrerSnap, buyerSnap] = await Promise.all([
        database().doc(`users/${referrer}`).get(),
        database().doc(`users/${buyer}`).get(),
      ])
      const payableAt = asDate(document.get('payableAt'))
      return {
        orderId: document.id,
        referrerEmail: String(referrerSnap.get('email') ?? ''),
        buyerEmail: String(buyerSnap.get('email') ?? ''),
        months: Number(document.get('months')) || 0,
        share: Number(document.get('share')) || 0,
        status: shareStatus(document.get('status'), payableAt, now),
        payableAt: payableAt?.toISOString() ?? null,
      }
    }),
  )
  return { shares }
})

export const staffMarkReferralPaid = onCall(async (request) => {
  const owner = await requireOwner(request)
  const orderId = (request.data as { orderId?: unknown } | undefined)?.orderId
  if (typeof orderId !== 'string' || !/^[a-f0-9]{32}$/.test(orderId))
    throw new HttpsError('invalid-argument', 'Order required')
  const reference = database().doc(`referralShares/${orderId}`)
  await database().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference)
    if (!snapshot.exists) throw new HttpsError('not-found', 'Share missing')
    const payableAt = asDate(snapshot.get('payableAt'))
    const status = shareStatus(snapshot.get('status'), payableAt, new Date())
    if (status !== 'payable')
      throw new HttpsError('failed-precondition', 'Share is not payable yet')
    transaction.set(
      reference,
      {
        status: 'paid',
        paidOutAt: FieldValue.serverTimestamp(),
        paidOutBy: owner,
      },
      { merge: true },
    )
  })
  return { ok: true }
})
