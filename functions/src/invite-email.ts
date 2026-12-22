import { createHash } from 'node:crypto'

import {
  DocumentReference,
  FieldValue,
  getFirestore,
  Timestamp,
} from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { defineSecret } from 'firebase-functions/params'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'

import { normalizeReferralCode } from './referral-math.js'
import { inviteEmailText, TKind } from './text.js'

// Emails to people invited before they have an account (`pendingInvites`,
// see firestore.rules), sent with Cloudflare Email Sending. Set both
// secrets in Secret Manager before deploying.
const emailToken = defineSecret('CLOUDFLARE_EMAIL_TOKEN')
const emailAccount = defineSecret('CLOUDFLARE_ACCOUNT_ID')

const SITE = 'https://catatsaja.ardeman.com'
const FROM = { address: 'noreply@catatsaja.ardeman.com', name: 'Catat Saja' }

// Nobody can use this to flood an address or send in bulk: at most this
// many emails per inviter and per address each day, and one per inviter
// and address a week. Over a limit the invite still stands; the inviter
// can send the link themselves.
const PER_SENDER_A_DAY = 20
const PER_ADDRESS_A_DAY = 3
const SAME_SENDER_MS = 7 * 24 * 60 * 60 * 1000
// An invite nobody signed up for in this long is removed.
const EXPIRES_MS = 30 * 24 * 60 * 60 * 1000

const kinds = new Set(['notes', 'tasks', 'finances', 'healthLogs'])

// Addresses are kept only hashed in the limits.
const addressKey = (email: string) =>
  createHash('sha256').update(email).digest('hex')

const setStatus = async (
  reference: DocumentReference,
  emailStatus: 'sent' | 'skipped' | 'failed',
) => {
  try {
    await reference.update({
      emailStatus,
      emailedAt: FieldValue.serverTimestamp(),
    })
  } catch {
    // Cancelled or sent meanwhile: nothing to record.
  }
}

// Counts this email against the limits, unless one of them is reached.
const takeAllowance = (owner: string, email: string) => {
  const database = getFirestore()
  const day = new Date().toISOString().slice(0, 10)
  const senderReference = database.doc(`inviteEmailSenders/${owner}`)
  const addressReference = database.doc(
    `inviteEmailAddresses/${addressKey(email)}`,
  )
  return database.runTransaction(async (transaction) => {
    const [sender, address] = await Promise.all([
      transaction.get(senderReference),
      transaction.get(addressReference),
    ])
    const today = (snapshot: FirebaseFirestore.DocumentSnapshot) =>
      snapshot.get('day') === day ? Number(snapshot.get('count')) || 0 : 0
    const last = address.get(`lastBy.${owner}`) as Timestamp | undefined
    if (
      today(sender) >= PER_SENDER_A_DAY ||
      today(address) >= PER_ADDRESS_A_DAY ||
      (last && Date.now() - last.toMillis() < SAME_SENDER_MS)
    )
      return false
    const now = Timestamp.now()
    transaction.set(senderReference, {
      day,
      count: today(sender) + 1,
      updatedAt: now,
    })
    transaction.set(
      addressReference,
      {
        day,
        count: today(address) + 1,
        lastBy: { [owner]: now },
        updatedAt: now,
      },
      { merge: true },
    )
    return true
  })
}

export const sendInviteEmail = onDocumentCreated(
  {
    document: 'pendingInvites/{inviteId}',
    secrets: [emailToken, emailAccount],
  },
  async (event) => {
    const snapshot = event.data
    if (!snapshot) return
    const owner = String(snapshot.get('owner') ?? '')
    const email = String(snapshot.get('email') ?? '')
    const kind = String(snapshot.get('collection') ?? '')
    const database = getFirestore()

    const item = kinds.has(kind)
      ? await database.doc(`${kind}/${snapshot.get('item')}`).get()
      : undefined
    if (
      !item?.exists ||
      item.get('owner') !== owner ||
      item.get('deletedAt') ||
      !(await takeAllowance(owner, email))
    ) {
      await setStatus(snapshot.ref, 'skipped')
      return
    }

    const sender = await database.doc(`users/${owner}`).get()
    const code = normalizeReferralCode(sender.get('referralCode'))
    const link = code ? `${SITE}/?ref=${code}` : `${SITE}/`
    const senderEmail = String(sender.get('email') ?? '')
    const words = inviteEmailText(
      snapshot.get('lang') === 'id' ? 'id' : 'en',
      kind as TKind,
      {
        name: String(sender.get('displayName') ?? '').slice(0, 60),
        email: senderEmail,
      },
      email,
      link,
    )

    try {
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${emailAccount.value()}/email/sending/send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${emailToken.value()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: email,
            from: FROM,
            ...(senderEmail && { reply_to: senderEmail }),
            subject: words.subject,
            text: words.text,
            html: words.html,
          }),
        },
      )
      let body: { success?: boolean; errors?: unknown } | undefined
      try {
        body = (await response.json()) as typeof body
      } catch {
        // Not JSON: refused below by its status.
      }
      if (!response.ok || !body?.success) {
        logger.error('Invite email refused', response.status, body?.errors)
        await setStatus(snapshot.ref, 'failed')
        return
      }
      await setStatus(snapshot.ref, 'sent')
    } catch (error) {
      logger.error('Invite email failed', error)
      await setStatus(snapshot.ref, 'failed')
    }
  },
)

// Invites nobody signed up for are removed after 30 days, and the limits'
// records once they no longer hold anything back.
export const expirePendingInvites = onSchedule('every 24 hours', async () => {
  const database = getFirestore()
  const now = Date.now()
  const [invites, senders, addresses] = await Promise.all([
    database
      .collection('pendingInvites')
      .where('createdAt', '<=', Timestamp.fromMillis(now - EXPIRES_MS))
      .limit(400)
      .get(),
    database
      .collection('inviteEmailSenders')
      .where('updatedAt', '<=', Timestamp.fromMillis(now - SAME_SENDER_MS))
      .limit(400)
      .get(),
    database
      .collection('inviteEmailAddresses')
      .where('updatedAt', '<=', Timestamp.fromMillis(now - SAME_SENDER_MS))
      .limit(400)
      .get(),
  ])
  const batch = database.batch()
  for (const document of [...invites.docs, ...senders.docs, ...addresses.docs])
    batch.delete(document.ref)
  await batch.commit()
})
