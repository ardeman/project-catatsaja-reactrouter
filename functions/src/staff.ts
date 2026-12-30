import { getAuth, type UserMetadata } from 'firebase-admin/auth'
import {
  AggregateField,
  FieldValue,
  getFirestore,
  Timestamp,
} from 'firebase-admin/firestore'
import {
  CallableRequest,
  HttpsError,
  onCall,
} from 'firebase-functions/v2/https'

import { planEndsAtAfterRefund, planEndsAtTimestamp } from './plus.js'
import { normalizeReferralCode, referralShareStatus } from './referral-math.js'

// Site staff: admin looks up an account and sets Plus; owner also lists
// accounts, sets maintenance and names admins. Every call checks `staff/{uid}`
// on the server. Item content is never read.

type TRole = 'owner' | 'admin'

type TAccount = {
  uid: string
  email: string
  displayName: string
  photoURL: string
  createdAt: string | null
  encrypted: boolean
  plan: 'plus' | null
  planEndsAt: string | null
  staffRole: TRole | null
  lastSignInAt: string | null
  lastAccessAt: string | null
  // Counts of items this account owns. Content is never read.
  usage: {
    notes: number
    tasks: number
    finances: number
    healthLogs: number
    aiThisMonth: number
    aiTotal: number
    aiLastUsedAt: string | null
  }
}

// An older app sends no page size and still gets five. The current app asks
// for 5, 10, 20 or 50.
const legacyPageSize = 5
const pageSizes = new Set([5, 10, 20, 50])
const plusMonths = new Set([1, 3, 12])
const accountSorts = [
  'priority',
  'newest',
  'oldest',
  'name',
  'email',
  'recent',
  'plus',
  'usage',
] as const
type TAccountSort = (typeof accountSorts)[number]

const database = () => getFirestore()

const iso = (value: unknown) =>
  value instanceof Timestamp ? value.toDate().toISOString() : null

const asRecord = (data: unknown) =>
  data !== null && typeof data === 'object'
    ? (data as Record<string, unknown>)
    : {}

const asEmail = (value: unknown) => {
  if (typeof value !== 'string') return
  const email = value.trim().toLowerCase()
  if (!email.includes('@') || email.length > 320) return
  return email
}

const asUid = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 128
    ? value
    : undefined

// Accounts already on screen. A later page skips them, so a sign-in, a rename,
// an email change or a new account between pages cannot repeat or hide someone.
const asSeen = (value: unknown) => {
  if (value === undefined) return
  if (!Array.isArray(value) || value.length > 5000)
    throw new HttpsError('invalid-argument', 'Invalid account list')
  const seen = new Set<string>()
  for (const item of value) {
    const uid = asUid(item)
    if (!uid) throw new HttpsError('invalid-argument', 'Invalid account list')
    seen.add(uid)
  }
  return seen
}

const asPageSize = (value: unknown) => {
  if (value === undefined) return legacyPageSize
  if (typeof value !== 'number' || !pageSizes.has(value))
    throw new HttpsError('invalid-argument', 'Invalid account list')
  return value
}

const pageOf = (uids: string[], pageSize: number) => {
  const page = uids.slice(0, pageSize)
  return {
    uids: page,
    nextCursor: uids.length > pageSize ? (page.at(-1) ?? null) : null,
  }
}

// Part of a name or an email, matched without case. The callable client
// sends a missing search as null.
const asSearch = (value: unknown) => {
  if (value === undefined || value === null) return
  if (typeof value !== 'string' || value.length > 100)
    throw new HttpsError('invalid-argument', 'Invalid account search')
  return value.trim().toLowerCase() || undefined
}

const asSort = (value: unknown): TAccountSort =>
  accountSorts.includes(value as TAccountSort)
    ? (value as TAccountSort)
    : 'newest'

const requireAuth = (request: CallableRequest) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required')
  return request.auth
}

const staffRole = async (uid: string) => {
  const snapshot = await database().doc(`staff/${uid}`).get()
  const role = snapshot.get('role')
  return role === 'owner' || role === 'admin' ? role : undefined
}

const requireStaff = async (request: CallableRequest) => {
  const auth = requireAuth(request)
  const role = await staffRole(auth.uid)
  if (!role) throw new HttpsError('permission-denied', 'Staff only')
  return { uid: auth.uid, email: String(auth.token.email ?? ''), role }
}

const requireOwner = async (request: CallableRequest) => {
  const staff = await requireStaff(request)
  if (staff.role !== 'owner')
    throw new HttpsError('permission-denied', 'Owner only')
  return staff
}

const uidForEmail = async (email: string) => {
  const lookup = await database().doc(`userLookup/${email}`).get()
  const fromLookup = lookup.get('uid')
  if (typeof fromLookup === 'string' && fromLookup) return fromLookup
  try {
    const user = await getAuth().getUserByEmail(email)
    return user.uid
  } catch {
    throw new HttpsError('not-found', 'No account uses that email')
  }
}

const ownedCount = async (collection: string, uid: string) => {
  const snapshot = await database()
    .collection(collection)
    .where('owner', '==', uid)
    .get()
  return snapshot.docs.filter((document) => !document.get('deletedAt')).length
}

const timeOf = (value: string | null | undefined) => {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

// A session renews its token about hourly while the app is in use, so the last
// renewal is close to the last visit. An account without one has its sign-in.
const lastAccessMs = (metadata: UserMetadata) =>
  Math.max(timeOf(metadata.lastRefreshTime), timeOf(metadata.lastSignInTime))

const isoOf = (time: number) => (time ? new Date(time).toISOString() : null)

const lastTimes = async (uid: string) => {
  try {
    const { metadata } = await getAuth().getUser(uid)
    return {
      lastSignInAt: isoOf(timeOf(metadata.lastSignInTime)),
      lastAccessAt: isoOf(lastAccessMs(metadata)),
    }
  } catch {
    return { lastSignInAt: null, lastAccessAt: null }
  }
}

const lastAccesses = async (uids: string[]) => {
  const accessed = new Map<string, number>()
  for (let index = 0; index < uids.length; index += 100) {
    const batch = uids.slice(index, index + 100)
    const result = await getAuth().getUsers(batch.map((uid) => ({ uid })))
    for (const user of result.users)
      accessed.set(user.uid, lastAccessMs(user.metadata))
  }
  return accessed
}

// Sorts that Firestore cannot order read every account, then page the result.
const pageSorted = (
  uids: string[],
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  if (seen || matches)
    return pageOf(
      uids.filter(
        (uid) => !seen?.has(uid) && (matches === undefined || matches.has(uid)),
      ),
      pageSize,
    )
  const start = cursor ? Math.max(0, uids.indexOf(cursor) + 1) : 0
  return pageOf(uids.slice(start), pageSize)
}

const byScore =
  (score: Map<string, number>) => (left: string, right: string) => {
    const delta = (score.get(right) ?? 0) - (score.get(left) ?? 0)
    return delta === 0 ? left.localeCompare(right) : delta
  }

const pageByRecentAccess = async (
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  const snapshot = await database().collection('users').select().get()
  const uids = snapshot.docs
    .map((document) => document.id)
    .filter((uid) => matches === undefined || matches.has(uid))
  uids.sort(byScore(await lastAccesses(uids)))
  return pageSorted(uids, cursor, seen, pageSize, matches)
}

const plusEnds = async () => {
  const snapshot = await database()
    .collection('users')
    .select('plan', 'planEndsAt')
    .get()
  const ends = new Map<string, number>()
  for (const document of snapshot.docs) {
    const value = document.get('planEndsAt')
    ends.set(
      document.id,
      document.get('plan') === 'plus' && value instanceof Timestamp
        ? value.toMillis()
        : 0,
    )
  }
  return {
    uids: snapshot.docs.map((document) => document.id),
    ends,
  }
}

// Active Plus first, the latest end at the top. 0 when the Plus rank is equal,
// so a caller can continue with another key.
const comparePlus = (ends: Map<string, number>, now: number) => {
  return (left: string, right: string) => {
    const leftAt = ends.get(left) ?? 0
    const rightAt = ends.get(right) ?? 0
    const isLeftActive = leftAt > now
    const isRightActive = rightAt > now
    if (isLeftActive !== isRightActive) return isLeftActive ? -1 : 1
    return rightAt - leftAt
  }
}

// Active Plus first, the latest end at the top. Expired Plus and no Plus
// follow, still by end date when there is one.
const pageByPlus = async (
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  const { uids: all, ends } = await plusEnds()
  const uids = all.filter((uid) => matches === undefined || matches.has(uid))
  const byPlus = comparePlus(ends, Date.now())
  uids.sort((left, right) => {
    const delta = byPlus(left, right)
    return delta === 0 ? left.localeCompare(right) : delta
  })
  return pageSorted(uids, cursor, seen, pageSize, matches)
}

const usageScore = async (uid: string) => {
  const [notes, tasks, finances, healthLogs, ai] = await Promise.all([
    ownedCount('notes', uid),
    ownedCount('tasks', uid),
    ownedCount('finances', uid),
    ownedCount('healthLogs', uid),
    database().doc(`aiUsage/${uid}`).get(),
  ])
  return notes + tasks + finances + healthLogs + (Number(ai.get('total')) || 0)
}

const usageScores = async (uids: string[]) => {
  const scores = new Map<string, number>()
  for (let index = 0; index < uids.length; index += 20) {
    const batch = uids.slice(index, index + 20)
    const rows = await Promise.all(
      batch.map(async (uid) => [uid, await usageScore(uid)] as const),
    )
    for (const [uid, score] of rows) scores.set(uid, score)
  }
  return scores
}

const pageByUsage = async (
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  const snapshot = await database().collection('users').select().get()
  const uids = snapshot.docs
    .map((document) => document.id)
    .filter((uid) => matches === undefined || matches.has(uid))
  uids.sort(byScore(await usageScores(uids)))
  return pageSorted(uids, cursor, seen, pageSize, matches)
}

// Default list: Plus that ends latest, then the most usage, then the most
// recent access.
const pageByPriority = async (
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  const { uids: all, ends } = await plusEnds()
  const uids = all.filter((uid) => matches === undefined || matches.has(uid))
  const byPlus = comparePlus(ends, Date.now())
  const scores = await usageScores(uids)
  const accessed = await lastAccesses(uids)
  uids.sort((left, right) => {
    const plus = byPlus(left, right)
    if (plus !== 0) return plus
    const usage = (scores.get(right) ?? 0) - (scores.get(left) ?? 0)
    if (usage !== 0) return usage
    const recent = (accessed.get(right) ?? 0) - (accessed.get(left) ?? 0)
    return recent === 0 ? left.localeCompare(right) : recent
  })
  return pageSorted(uids, cursor, seen, pageSize, matches)
}

const matchingAccounts = async (search: string | undefined) => {
  if (!search) return
  const snapshot = await database()
    .collection('users')
    .select('email', 'displayName')
    .get()
  return new Set(
    snapshot.docs
      .filter(
        (document) =>
          String(document.get('email') ?? '')
            .toLowerCase()
            .includes(search) ||
          String(document.get('displayName') ?? '')
            .toLowerCase()
            .includes(search),
      )
      .map((document) => document.id),
  )
}

const pageByField = async (
  sort: TAccountSort,
  cursor: string | undefined,
  seen: Set<string> | undefined,
  pageSize: number,
  matches: Set<string> | undefined,
) => {
  const field =
    sort === 'name' ? 'displayName' : sort === 'email' ? 'email' : 'createdAt'
  const direction = ['oldest', 'name', 'email'].includes(sort) ? 'asc' : 'desc'
  const ordered = database().collection('users').orderBy(field, direction)
  // An older app sends only the last account. Keep that path until it reloads.
  if (!seen && !matches) {
    let query = ordered.limit(pageSize + 1)
    if (cursor) {
      const cursorSnap = await database().doc(`users/${cursor}`).get()
      if (cursorSnap.exists) query = query.startAfter(cursorSnap)
    }
    const snapshot = await query.get()
    return pageOf(
      snapshot.docs.map((document) => document.id),
      pageSize,
    )
  }
  const snapshot = await ordered.select().get()
  return pageOf(
    snapshot.docs
      .map((document) => document.id)
      .filter(
        (uid) => !seen?.has(uid) && (matches === undefined || matches.has(uid)),
      ),
    pageSize,
  )
}

const accountOf = async (uid: string): Promise<TAccount> => {
  const [profile, staff, notes, tasks, finances, healthLogs, times, aiUsage] =
    await Promise.all([
      database().doc(`users/${uid}`).get(),
      database().doc(`staff/${uid}`).get(),
      ownedCount('notes', uid),
      ownedCount('tasks', uid),
      ownedCount('finances', uid),
      ownedCount('healthLogs', uid),
      lastTimes(uid),
      database().doc(`aiUsage/${uid}`).get(),
    ])
  if (!profile.exists) throw new HttpsError('not-found', 'Unknown account')
  const role = staff.get('role')
  return {
    uid,
    email: String(profile.get('email') ?? ''),
    displayName: String(profile.get('displayName') ?? ''),
    photoURL: String(profile.get('photoURL') ?? ''),
    createdAt: iso(profile.get('createdAt')),
    encrypted: typeof profile.get('publicKey') === 'string',
    plan: profile.get('plan') === 'plus' ? 'plus' : null,
    planEndsAt: iso(profile.get('planEndsAt')),
    staffRole: role === 'owner' || role === 'admin' ? role : null,
    ...times,
    usage: {
      notes,
      tasks,
      finances,
      healthLogs,
      aiThisMonth:
        aiUsage.get('month') === new Date().toISOString().slice(0, 7)
          ? Number(aiUsage.get('monthCount')) || 0
          : 0,
      aiTotal: Number(aiUsage.get('total')) || 0,
      aiLastUsedAt: iso(aiUsage.get('lastUsedAt')),
    },
  }
}

const deliveriesOf = async (uid: string) => {
  const snapshot = await database()
    .collection('plusDeliveries')
    .where('uid', '==', uid)
    .orderBy('createdAt', 'desc')
    .limit(10)
    .get()
  return snapshot.docs.map((document) => ({
    orderId: document.id,
    months: Number(document.get('months') ?? 0),
    paidAt: String(document.get('paidAt') ?? ''),
    planEndsAt: iso(document.get('planEndsAt')) ?? '',
    refundedAt: iso(document.get('refundedAt')),
  }))
}

// Who invited this account, whom it invited, and its shares of their Plus
// purchases.
const referralOf = async (uid: string) => {
  const [profile, invitees, shares] = await Promise.all([
    database().doc(`users/${uid}`).get(),
    database()
      .collection('users')
      .where('referredBy', '==', uid)
      .limit(500)
      .get(),
    database()
      .collection('referralShares')
      .where('referrer', '==', uid)
      .limit(500)
      .get(),
  ])
  const emails = new Map(
    invitees.docs.map((document) => [
      document.id,
      String(document.get('email') ?? ''),
    ]),
  )
  const referrer = profile.get('referredBy')
  const missing = [
    ...(typeof referrer === 'string' ? [referrer] : []),
    ...shares.docs.map((document) => String(document.get('buyer') ?? '')),
  ].filter((other) => other && !emails.has(other))
  const others = await Promise.all(
    [...new Set(missing)].map((other) =>
      database().doc(`users/${other}`).get(),
    ),
  )
  for (const other of others)
    emails.set(other.id, String(other.get('email') ?? ''))

  const now = new Date()
  const earnings = shares.docs
    .map((document) => {
      const payableAt = document.get('payableAt')
      const payable =
        payableAt instanceof Timestamp ? payableAt.toDate() : undefined
      return {
        orderId: document.id,
        buyerEmail: emails.get(String(document.get('buyer') ?? '')) ?? '',
        months: Number(document.get('months')) || 0,
        share: Number(document.get('share')) || 0,
        status: referralShareStatus(document.get('status'), payable, now),
        payableAt: payable?.toISOString() ?? null,
      }
    })
    .toSorted((a, b) => (b.payableAt ?? '').localeCompare(a.payableAt ?? ''))
  const sum = (status: string) =>
    earnings
      .filter((earning) => earning.status === status)
      .reduce((total, earning) => total + earning.share, 0)

  return {
    code: normalizeReferralCode(profile.get('referralCode')) ?? null,
    invitedBy:
      typeof referrer === 'string'
        ? {
            email: emails.get(referrer) ?? '',
            rewarded: profile.get('referralRewardedAt') !== undefined,
          }
        : null,
    invited: invitees.docs
      .map((document) => ({
        uid: document.id,
        email: String(document.get('email') ?? ''),
        displayName: String(document.get('displayName') ?? ''),
        photoURL: String(document.get('photoURL') ?? ''),
        createdAt: iso(document.get('createdAt')),
        rewarded: document.get('referralRewardedAt') !== undefined,
      }))
      .toSorted((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    shares: earnings,
    holding: sum('holding'),
    payable: sum('payable'),
    paid: sum('paid'),
  }
}

const writeAudit = async (
  actor: { uid: string; email: string },
  action: string,
  detail: Record<string, unknown>,
) => {
  await database()
    .collection('staffAudit')
    .add({
      action,
      actor: actor.uid,
      actorEmail: actor.email,
      ...detail,
      createdAt: FieldValue.serverTimestamp(),
    })
}

export const staffLookup = onCall(async (request) => {
  await requireStaff(request)
  const email = asEmail(asRecord(request.data).email)
  if (!email) throw new HttpsError('invalid-argument', 'Email required')
  const uid = await uidForEmail(email)
  const [account, deliveries, referral] = await Promise.all([
    accountOf(uid),
    deliveriesOf(uid),
    referralOf(uid),
  ])
  return { account, deliveries, referral }
})

export const staffListAccounts = onCall(async (request) => {
  await requireOwner(request)
  const body = asRecord(request.data)
  const cursor = asUid(body.cursor)
  const sort = asSort(body.sort)
  const seen = asSeen(body.seen)
  const pageSize = asPageSize(body.limit)
  const matches = await matchingAccounts(asSearch(body.search))
  const page =
    sort === 'priority'
      ? await pageByPriority(cursor, seen, pageSize, matches)
      : sort === 'recent'
        ? await pageByRecentAccess(cursor, seen, pageSize, matches)
        : sort === 'plus'
          ? await pageByPlus(cursor, seen, pageSize, matches)
          : sort === 'usage'
            ? await pageByUsage(cursor, seen, pageSize, matches)
            : await pageByField(sort, cursor, seen, pageSize, matches)
  const accounts = await Promise.all(page.uids.map((uid) => accountOf(uid)))
  return { accounts, nextCursor: page.nextCursor }
})

const collectionCount = async (collection: string) => {
  const total = await database().collection(collection).count().get()
  const trashed = await database()
    .collection(collection)
    .where('deletedAt', '>', Timestamp.fromMillis(0))
    .count()
    .get()
  return total.data().count - trashed.data().count
}

export const staffOverview = onCall(async (request) => {
  await requireOwner(request)
  const [users, plus, config, notes, tasks, finances, healthLogs, ai] =
    await Promise.all([
      database().collection('users').count().get(),
      database().collection('users').where('plan', '==', 'plus').count().get(),
      database().doc('config/app').get(),
      collectionCount('notes'),
      collectionCount('tasks'),
      collectionCount('finances'),
      collectionCount('healthLogs'),
      database()
        .collection('aiUsage')
        .aggregate({ total: AggregateField.sum('total') })
        .get(),
    ])
  return {
    accounts: users.data().count,
    plus: plus.data().count,
    maintenance: config.get('maintenance') === true,
    notes,
    tasks,
    finances,
    healthLogs,
    // How many Gemini calls have been recorded, never what was sent.
    ai: Number(ai.data().total) || 0,
  }
})

const OVERVIEW_HISTORY_DAYS = 30

const utcDateKey = (date: Date) => date.toISOString().slice(0, 10)

const recentUtcDates = (days: number, now = new Date()) => {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  )
  const dates: string[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(end)
    day.setUTCDate(end.getUTCDate() - offset)
    dates.push(utcDateKey(day))
  }
  return dates
}

const collectionDailyCounts = async (
  collection: string,
  since: Timestamp,
  byDate: Map<string, Record<string, number>>,
  field: string,
) => {
  const snapshot = await database()
    .collection(collection)
    .where('createdAt', '>=', since)
    .select('createdAt', 'deletedAt')
    .get()
  for (const document_ of snapshot.docs) {
    if (document_.get('deletedAt')) continue
    const createdAt = document_.get('createdAt')
    if (!(createdAt instanceof Timestamp)) continue
    const bucket = byDate.get(utcDateKey(createdAt.toDate()))
    if (bucket) bucket[field] += 1
  }
}

export const staffOverviewHistory = onCall(async (request) => {
  await requireOwner(request)
  const dates = recentUtcDates(OVERVIEW_HISTORY_DAYS)
  const since = Timestamp.fromDate(new Date(`${dates[0]}T00:00:00.000Z`))
  const byDate = new Map(
    dates.map((date) => [
      date,
      {
        accounts: 0,
        plus: 0,
        withoutPlus: 0,
        notes: 0,
        tasks: 0,
        finances: 0,
        healthLogs: 0,
        ai: 0,
      },
    ]),
  )

  const [usersSnapshot, aiDailyDocuments] = await Promise.all([
    database()
      .collection('users')
      .where('createdAt', '>=', since)
      .select('createdAt', 'plan')
      .get(),
    database().getAll(
      ...dates.map((date) => database().doc(`aiUsageDaily/${date}`)),
    ),
    collectionDailyCounts('notes', since, byDate, 'notes'),
    collectionDailyCounts('tasks', since, byDate, 'tasks'),
    collectionDailyCounts('finances', since, byDate, 'finances'),
    collectionDailyCounts('healthLogs', since, byDate, 'healthLogs'),
  ])

  for (const document_ of usersSnapshot.docs) {
    const createdAt = document_.get('createdAt')
    if (!(createdAt instanceof Timestamp)) continue
    const bucket = byDate.get(utcDateKey(createdAt.toDate()))
    if (!bucket) continue
    bucket.accounts += 1
    if (document_.get('plan') === 'plus') bucket.plus += 1
    else bucket.withoutPlus += 1
  }

  for (const [index, document_] of aiDailyDocuments.entries()) {
    const bucket = byDate.get(dates[index])
    if (bucket && document_.exists)
      bucket.ai = Number(document_.get('count')) || 0
  }

  return {
    days: dates.map((date) => ({
      date,
      ...byDate.get(date)!,
    })),
  }
})

export const staffSetPlus = onCall(async (request) => {
  const staff = await requireStaff(request)
  const body = asRecord(request.data)
  const uid = asUid(body.uid)
  if (!uid) throw new HttpsError('invalid-argument', 'Account required')
  const months = body.months
  const endsAt = typeof body.endsAt === 'string' ? body.endsAt : undefined
  if ((months === undefined) === (endsAt === undefined))
    throw new HttpsError('invalid-argument', 'Give months or an end date')

  const profile = database().doc(`users/${uid}`)
  const snapshot = await profile.get()
  if (!snapshot.exists) throw new HttpsError('not-found', 'Unknown account')

  let planEndsAt: Timestamp
  if (typeof months === 'number' && plusMonths.has(months)) {
    planEndsAt = planEndsAtTimestamp(
      new Date(),
      snapshot.get('planEndsAt') as Timestamp | undefined,
      months,
    )
  } else if (endsAt) {
    const date = new Date(endsAt)
    if (Number.isNaN(date.getTime()))
      throw new HttpsError('invalid-argument', 'End date is not valid')
    planEndsAt = Timestamp.fromDate(date)
  } else {
    throw new HttpsError('invalid-argument', 'Months must be 1, 3 or 12')
  }

  await profile.set(
    { plan: 'plus', planEndsAt, plusTrial: FieldValue.delete() },
    { merge: true },
  )
  await writeAudit(staff, 'plus.grant', {
    target: uid,
    targetEmail: String(snapshot.get('email') ?? ''),
    months: typeof months === 'number' ? months : null,
    planEndsAt,
  })
  return { account: await accountOf(uid) }
})

// Records that an order was refunded: takes back the time it added and cancels
// the inviter's share. The money itself is returned by hand in Midtrans.
const refundOrder = async (request: CallableRequest, orderId: unknown) => {
  const staff = await requireOwner(request)
  const uid = asUid(asRecord(request.data).uid)
  if (!uid || typeof orderId !== 'string' || !/^[a-f0-9]{32}$/.test(orderId))
    throw new HttpsError('invalid-argument', 'Order required')
  const profile = database().doc(`users/${uid}`)
  const delivery = database().doc(`plusDeliveries/${orderId}`)
  const share = database().doc(`referralShares/${orderId}`)
  const email = await database().runTransaction(async (transaction) => {
    const [account, order, owed] = await Promise.all([
      transaction.get(profile),
      transaction.get(delivery),
      transaction.get(share),
    ])
    if (!account.exists || order.get('uid') !== uid)
      throw new HttpsError('not-found', 'Unknown order')
    // Pressed twice: the time is taken back once.
    if (order.get('refundedAt')) return
    const asDate = (value: unknown) =>
      value instanceof Timestamp ? value.toDate() : undefined
    const now = new Date()
    const endsAt = planEndsAtAfterRefund(
      now,
      asDate(account.get('planEndsAt')),
      {
        startsAt: asDate(order.get('startsAt')),
        endsAt: asDate(order.get('planEndsAt')) ?? now,
        months: Number(order.get('months')) || 0,
      },
    )
    transaction.update(
      profile,
      endsAt
        ? { planEndsAt: Timestamp.fromDate(endsAt) }
        : { plan: FieldValue.delete(), planEndsAt: FieldValue.delete() },
    )
    transaction.update(delivery, {
      refundedAt: FieldValue.serverTimestamp(),
      refundedBy: staff.uid,
    })
    // A share already transferred stays paid.
    if (owed.exists && owed.get('status') !== 'paid')
      transaction.update(share, { status: 'void' })
    return String(account.get('email') ?? '')
  })
  if (email !== undefined)
    await writeAudit(staff, 'plus.refund', {
      target: uid,
      targetEmail: email,
      orderId,
    })
  const [account, deliveries] = await Promise.all([
    accountOf(uid),
    deliveriesOf(uid),
  ])
  return { account, deliveries }
}

// Ends Plus, or with an `orderId`, takes back that order's time only.
export const staffRevokePlus = onCall(async (request) => {
  const { orderId } = asRecord(request.data)
  if (orderId !== undefined) return refundOrder(request, orderId)
  const staff = await requireStaff(request)
  const uid = asUid(asRecord(request.data).uid)
  if (!uid) throw new HttpsError('invalid-argument', 'Account required')
  const profile = database().doc(`users/${uid}`)
  const snapshot = await profile.get()
  if (!snapshot.exists) throw new HttpsError('not-found', 'Unknown account')
  await profile.update({
    plan: FieldValue.delete(),
    planEndsAt: FieldValue.delete(),
    plusTrial: FieldValue.delete(),
  })
  await writeAudit(staff, 'plus.revoke', {
    target: uid,
    targetEmail: String(snapshot.get('email') ?? ''),
  })
  return { account: await accountOf(uid) }
})

export const staffSetMaintenance = onCall(async (request) => {
  const staff = await requireOwner(request)
  const body = asRecord(request.data)
  if (typeof body.maintenance !== 'boolean')
    throw new HttpsError('invalid-argument', 'Maintenance must be on or off')

  const patch: Record<string, unknown> = { maintenance: body.maintenance }
  if (body.message !== undefined) {
    if (typeof body.message !== 'string' || body.message.length > 280)
      throw new HttpsError('invalid-argument', 'Message is too long')
    const message = body.message.trim()
    patch.message = message || FieldValue.delete()
  }
  if (body.until !== undefined) {
    if (body.until === null || body.until === '')
      patch.until = FieldValue.delete()
    else if (typeof body.until === 'string') {
      const date = new Date(body.until)
      if (Number.isNaN(date.getTime()))
        throw new HttpsError('invalid-argument', 'Until is not a date')
      patch.until = Timestamp.fromDate(date)
    } else throw new HttpsError('invalid-argument', 'Until is not a date')
  }
  if (body.minAppVersion !== undefined) {
    if (body.minAppVersion === null) patch.minAppVersion = FieldValue.delete()
    else if (
      typeof body.minAppVersion === 'number' &&
      Number.isSafeInteger(body.minAppVersion) &&
      body.minAppVersion >= 1
    )
      patch.minAppVersion = body.minAppVersion
    else
      throw new HttpsError('invalid-argument', 'Version must be a whole number')
  }

  await database().doc('config/app').set(patch, { merge: true })
  await writeAudit(
    staff,
    body.maintenance ? 'maintenance.on' : 'maintenance.off',
    {
      message: typeof patch.message === 'string' ? patch.message : null,
      minAppVersion:
        typeof patch.minAppVersion === 'number' ? patch.minAppVersion : null,
    },
  )
  return { ok: true }
})

export const staffSetAdmin = onCall(async (request) => {
  const staff = await requireOwner(request)
  const body = asRecord(request.data)
  const email = asEmail(body.email)
  if (!email) throw new HttpsError('invalid-argument', 'Email required')
  if (typeof body.admin !== 'boolean')
    throw new HttpsError('invalid-argument', 'Admin must be true or false')

  const uid = await uidForEmail(email)
  const current = await staffRole(uid)
  if (current === 'owner')
    throw new HttpsError('failed-precondition', 'The owner role stays')

  if (body.admin) {
    const account = await accountOf(uid)
    await database()
      .doc(`staff/${uid}`)
      .set({
        role: 'admin',
        email: account.email || email,
        displayName: account.displayName,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: staff.uid,
      })
    await writeAudit(staff, 'admin.add', {
      target: uid,
      targetEmail: account.email || email,
    })
  } else if (current === 'admin') {
    await database().doc(`staff/${uid}`).delete()
    await writeAudit(staff, 'admin.remove', { target: uid, targetEmail: email })
  }

  return { ok: true }
})
