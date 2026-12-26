import './setup.js'

import {
  FieldValue,
  getFirestore,
  QueryDocumentSnapshot,
  Timestamp,
} from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { logger } from 'firebase-functions'
import { defineSecret } from 'firebase-functions/params'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'

import { emailSecrets, sendEmail } from './email.js'
import { remindPlusEnding } from './plus-reminder.js'
import {
  parseDeliverBody,
  planEndsAtTimestamp,
  signCheckoutToken,
  verifyDeliverySignature,
} from './plus.js'
import { pushResult } from './push-result.js'
import { recordReferralShare } from './referral.js'
import { invitationText, reminderText, TKind, TLang } from './text.js'

export { recordAiUse } from './ai-usage.js'
export { grantPlusTrial } from './plus-trial.js'
export {
  claimReferral,
  ensureReferralCode,
  myReferral,
  staffMarkReferralPaid,
  staffReferralShares,
} from './referral.js'
export { deleteAccount } from './delete-account.js'
export { reviewFeedback, submitFeedback } from './feedback.js'
export { expirePendingInvites, sendInviteEmail } from './invite-email.js'
export { reportClientError } from './report-client-error.js'
export { purgeTrash } from './trash.js'

export {
  staffListAccounts,
  staffLookup,
  staffOverview,
  staffOverviewHistory,
  staffRevokePlus,
  staffSetAdmin,
  staffSetMaintenance,
  staffSetPlus,
} from './staff.js'

// Shared with Dahlunas: delivery HMAC and checkout-token HMAC. Set in
// Secret Manager before deploying these functions.
const deliverySecret = defineSecret('DAHLUNAS_DELIVERY_SECRET')
const checkoutSecret = defineSecret('PLUS_CHECKOUT_SECRET')

// Cloud Functions that send push notifications (invitations, health
// reminders, task due dates, recurring entries). They never read what an
// item says: an item's title or a medicine's name reaches a device only
// sealed for it by the sender's app.

const pages: Record<TKind, string> = {
  notes: '/notes',
  tasks: '/tasks',
  finances: '/finances',
  healthLogs: '/health',
}

// Tokens Cloud Messaging no longer knows: the device was reset, the app
// uninstalled or the permission taken back.
const goneCodes = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
])

type TText = { title: string; body: string; detailed: string }

// One notification to each device of these people, in its language, with
// the text sealed for that device when there is one. A device whose token
// stopped working is removed.
const sendToDevices = async ({
  kind,
  people,
  text,
  sealed,
  link,
  tag,
  ttl,
}: {
  // What it is about (invitation, medicine, …), for the log.
  kind: string
  people: string[]
  text: (lang: TLang) => TText
  sealed: Record<string, string>
  link: string
  tag: string
  // Seconds Cloud Messaging keeps trying a device that is off.
  ttl?: number
}) => {
  const database = getFirestore()
  const tokens = await Promise.all(
    people.map(async (uid) => {
      const snapshot = await database
        .collection(`users/${uid}/pushTokens`)
        .get()
      return snapshot.docs.map((device) => ({ uid, device }))
    }),
  )
  const devices = tokens.flat()
  if (devices.length === 0) {
    logger.info('Push sent', pushResult(kind, []))
    return
  }

  const response = await getMessaging().sendEach(
    devices.map(({ device }) => {
      const words = text(device.get('lang') === 'id' ? 'id' : 'en')
      const sealedText = sealed[device.id]
      return {
        token: String(device.get('token')),
        data: {
          title: words.title,
          body: words.body,
          ...(sealedText && { detailed: words.detailed, sealed: sealedText }),
          link,
          tag,
        },
        webpush: {
          headers: {
            Urgency: 'high',
            ...(ttl !== undefined && { TTL: String(ttl) }),
          },
        },
      }
    }),
  )

  const result = pushResult(kind, response.responses)
  if (result.failed > 0) logger.warn('Push sent', result)
  else logger.info('Push sent', result)

  const gone = devices.filter((_, index) => {
    const code = response.responses[index]?.error?.code
    return code !== undefined && goneCodes.has(code)
  })
  if (gone.length === 0) return
  const batch = database.batch()
  for (const { uid, device } of gone) {
    batch.delete(device.ref)
    batch.delete(database.doc(`users/${uid}/pushKeys/${device.id}`))
  }
  await batch.commit()
}

type TMessage = {
  kind: 'invitation'
  to: string
  from: string
  collection: TKind
  item: string
  sealed: Record<string, string>
}

// An invitation's notification (`pushMessages`, written with the
// invitation; see firestore.rules), to each of the invited person's
// devices, then deleted.
export const sendInvitationPush = onDocumentCreated(
  'pushMessages/{messageId}',
  async (event) => {
    const snapshot = event.data
    if (!snapshot) return
    const message = snapshot.data() as TMessage
    const database = getFirestore()
    try {
      // Cancelled before it went out: nothing to say.
      const item = await database
        .doc(`${message.collection}/${message.item}`)
        .get()
      const invited: string[] = item.get('invites.read') ?? []
      if (!invited.includes(message.to)) return

      const sender = await database.doc(`users/${message.from}`).get()
      const name = String(sender.get('displayName') ?? '').slice(0, 60)
      await sendToDevices({
        kind: 'invitation',
        people: [message.to],
        text: (lang) => invitationText(lang, message.collection, name),
        sealed: message.sealed ?? {},
        link: pages[message.collection],
        tag: `invitation-${message.item}`,
      })
    } finally {
      await snapshot.ref.delete()
    }
  },
)

// A time this long past still goes out (the function runs every few
// minutes and may start late); older ones were missed and stay in the app.
const LATE_MS = 15 * 60_000

// A reminder's, a medicine's, a task's or a recurring entry's notification,
// to everyone with access to the item (or only its owner, `ownerOnly`, or
// only the people who can write it, `writersOnly`), when one of its times
// has come (`pushSchedule`, kept by the app; see firestore.rules). Times
// that have passed are taken off, and the schedule is deleted once none
// are left or the item is gone.
const sendReminder = async (schedule: QueryDocumentSnapshot, now: number) => {
  const logReference = schedule.ref.parent.parent
  const log = logReference ? await logReference.get() : undefined
  // Rewritten by the app since it was read: its times are its own.
  const unchanged = { lastUpdateTime: schedule.updateTime }
  if (!log?.exists || log.get('deletedAt')) {
    await schedule.ref.delete(unchanged)
    return
  }

  const times = ((schedule.get('times') ?? []) as Timestamp[]).map((time) =>
    time.toMillis(),
  )
  const left = times.filter((time) => time > now).toSorted((a, b) => a - b)
  try {
    if (left.length > 0)
      await schedule.ref.update(
        {
          times: left.map((time) => Timestamp.fromMillis(time)),
          next: Timestamp.fromMillis(left[0]),
        },
        unchanged,
      )
    else await schedule.ref.delete(unchanged)
  } catch {
    // Changed meanwhile: what the app wrote stands, and nothing is sent
    // twice.
    return
  }

  if (times.every((time) => time > now || time <= now - LATE_MS)) return
  const storedKind = schedule.get('kind')
  const kind = ['medicine', 'task', 'bill'].includes(storedKind)
    ? storedKind
    : 'reminder'
  const people = [
    ...new Set<string>([
      log.get('owner'),
      ...(schedule.get('ownerOnly') === true
        ? []
        : schedule.get('writersOnly') === true
          ? (log.get('permissions.write') ?? [])
          : (log.get('permissions.read') ?? [])),
    ]),
  ].filter((uid) => typeof uid === 'string')
  const collection = logReference?.parent.id
  const page =
    collection === 'tasks'
      ? pages.tasks
      : collection === 'finances'
        ? pages.finances
        : pages.healthLogs
  await sendToDevices({
    kind,
    people,
    text: (lang) => reminderText(lang, kind),
    sealed: schedule.get('sealed') ?? {},
    link: `${page}/${log.id}`,
    tag: `reminder-${schedule.id}`,
    // A dose an hour late is no longer worth a notification.
    ttl: 3600,
  })
}

export const sendReminderPushes = onSchedule('every 5 minutes', async () => {
  const now = Date.now()
  const due = await getFirestore()
    .collectionGroup('pushSchedule')
    .where('next', '<=', Timestamp.fromMillis(now))
    .limit(500)
    .get()
  await Promise.all(
    due.docs.map(async (schedule) => {
      try {
        await sendReminder(schedule, now)
      } catch (error) {
        logger.error('Reminder push failed', schedule.ref.path, error)
      }
    }),
  )
})

// Dahlunas calls this after a prepaid Plus payment. Body is JSON; signature
// is hex(HMAC-SHA256(rawBody)) in X-Dahlunas-Signature. Idempotent per order.
export const deliverPlus = onRequest(
  { secrets: [deliverySecret], cors: false },
  async (request, response) => {
    if (request.method !== 'POST') {
      response.status(405).send('Method not allowed')
      return
    }
    const raw =
      typeof request.rawBody === 'object' && Buffer.isBuffer(request.rawBody)
        ? request.rawBody.toString('utf8')
        : typeof request.body === 'string'
          ? request.body
          : JSON.stringify(request.body ?? {})
    const signature = String(request.get('X-Dahlunas-Signature') ?? '')
    if (!verifyDeliverySignature(deliverySecret.value(), raw, signature)) {
      response.status(401).send('Invalid signature')
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      response.status(400).send('Invalid body')
      return
    }
    const body = parseDeliverBody(parsed)
    if (!body) {
      response.status(400).send('Invalid body')
      return
    }

    const database = getFirestore()
    const delivery = database.doc(`plusDeliveries/${body.orderId}`)
    const existing = await delivery.get()
    if (existing.exists) {
      // A refunded order owes nobody a share.
      if (!existing.get('refundedAt'))
        await recordReferralShare(
          body.uid,
          body.orderId,
          body.months,
          body.paidAt,
        )
      response.status(200).json({ ok: true, duplicate: true })
      return
    }

    const profile = database.doc(`users/${body.uid}`)

    try {
      await database.runTransaction(async (transaction) => {
        const again = await transaction.get(delivery)
        if (again.exists) return
        const snapshot = await transaction.get(profile)
        if (!snapshot.exists) {
          throw new Error('unknown-account')
        }
        const now = Timestamp.now()
        const current = snapshot.get('planEndsAt') as Timestamp | undefined
        const endsAt = planEndsAtTimestamp(now.toDate(), current, body.months)
        transaction.set(delivery, {
          uid: body.uid,
          months: body.months,
          paidAt: body.paidAt,
          // With `planEndsAt`, the time this order added (taken back on a refund).
          startsAt: current && current > now ? current : now,
          planEndsAt: endsAt,
          createdAt: FieldValue.serverTimestamp(),
        })
        transaction.set(
          profile,
          {
            plan: 'plus',
            planEndsAt: endsAt,
            plusTrial: FieldValue.delete(),
          },
          { merge: true },
        )
      })
    } catch (error) {
      if (error instanceof Error && error.message === 'unknown-account') {
        response.status(404).send('Unknown account')
        return
      }
      logger.error('deliverPlus failed', body.orderId, error)
      response.status(503).send('Retry')
      return
    }

    try {
      await recordReferralShare(
        body.uid,
        body.orderId,
        body.months,
        body.paidAt,
      )
    } catch (error) {
      logger.error('Referral share failed', body.orderId, error)
    }

    response.status(200).json({ ok: true })
  },
)

// Signed-in app: short-lived token naming the person for Dahlunas checkout.
// One email in the last week of a Plus someone bought (`plus-reminder.ts`).
export const sendPlusReminders = onSchedule(
  {
    schedule: 'every day 09:00',
    timeZone: 'Asia/Jakarta',
    timeoutSeconds: 540,
    secrets: emailSecrets,
  },
  () => remindPlusEnding(sendEmail),
)

export const mintPlusCheckout = onCall(
  { secrets: [checkoutSecret] },
  (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in required')
    }
    const email = request.auth.token.email
    if (typeof email !== 'string' || !email.includes('@')) {
      throw new HttpsError('failed-precondition', 'Account needs an email')
    }
    return {
      token: signCheckoutToken(checkoutSecret.value(), request.auth.uid, email),
    }
  },
)
