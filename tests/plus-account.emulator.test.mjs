// The monthly AI limit, refunds of Plus orders, last access and the email before Plus
// ends, against the Auth, Firestore and Functions emulators. Run via
// `pnpm test:functions`.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'

const PROJECT = 'demo-catatsaja'
const FUNCTIONS = `http://127.0.0.1:5001/${PROJECT}/asia-southeast2`
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const DAY = 24 * 60 * 60 * 1000

let database
let remindPlusEnding
let Timestamp
before(async () => {
  await import('../functions/lib/setup.js')
  const reminder = await import('../functions/lib/plus-reminder.js')
  remindPlusEnding = reminder.remindPlusEnding
  const { createRequire } = await import('node:module')
  const load = createRequire(
    new URL('../functions/package.json', import.meta.url),
  )
  const firestore = load('firebase-admin/firestore')
  database = firestore.getFirestore()
  Timestamp = firestore.Timestamp
})

const inDays = (days) => Timestamp.fromMillis(Date.now() + days * DAY)

const signUp = async (email, profile) => {
  const response = await fetch(`${AUTH}/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'password123',
      returnSecureToken: true,
    }),
  })
  const { localId: uid, idToken: token, refreshToken } = await response.json()
  // A trial already given, so creating the profile doesn't add one.
  await database.doc(`plusTrials/${uid}`).set({ grantedAt: Timestamp.now() })
  await database.doc(`users/${uid}`).set({ email, ...profile })
  return { uid, token, refreshToken, email }
}

const call = async (name, token, data) => {
  const response = await fetch(`${FUNCTIONS}/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ data }),
  })
  const body = await response.json()
  return { status: response.status, result: body.result }
}

const get = async (path) => {
  const snapshot = await database.doc(path).get()
  return snapshot.data()
}

describe('monthly AI limit', () => {
  const month = new Date().toISOString().slice(0, 7)
  const check = (token) =>
    call('recordAiUse', token, { feature: 'note', check: true })

  test('stops a free account at 30, and counts nothing when checking', async () => {
    const { uid, token } = await signUp('ai-free@example.com', {})
    await database.doc(`aiUsage/${uid}`).set({ month, monthCount: 29 })
    assert.equal((await check(token)).status, 200)
    assert.equal((await get(`aiUsage/${uid}`)).monthCount, 29)
    await call('recordAiUse', token, { feature: 'note' })
    assert.equal((await get(`aiUsage/${uid}`)).monthCount, 30)
    assert.equal((await check(token)).status, 429)
  })

  test('starts again in a new month', async () => {
    const { uid, token } = await signUp('ai-month@example.com', {})
    await database
      .doc(`aiUsage/${uid}`)
      .set({ month: '2020-01', monthCount: 500 })
    assert.equal((await check(token)).status, 200)
  })

  test('gives Plus 300, only while it lasts', async () => {
    const { uid, token } = await signUp('ai-plus@example.com', {
      plan: 'plus',
      planEndsAt: inDays(5),
    })
    const usage = database.doc(`aiUsage/${uid}`)
    await usage.set({ month, monthCount: 299 })
    assert.equal((await check(token)).status, 200)
    await usage.set({ month, monthCount: 300 })
    assert.equal((await check(token)).status, 429)
    await usage.set({ month, monthCount: 30 })
    await database.doc(`users/${uid}`).update({ planEndsAt: inDays(-1) })
    assert.equal((await check(token)).status, 429)
  })
})

describe('refund of a Plus order', () => {
  const orderId = (letter) => letter.repeat(32)
  let owner
  before(async () => {
    owner = await signUp('refund-owner@example.com', {})
    await database.doc(`staff/${owner.uid}`).set({ role: 'owner' })
  })

  test('takes back only that order, once, and cancels the share', async () => {
    const endsAt = inDays(40)
    const buyer = await signUp('refund-buyer@example.com', {
      plan: 'plus',
      planEndsAt: endsAt,
    })
    const id = orderId('d')
    await database.doc(`plusDeliveries/${id}`).set({
      uid: buyer.uid,
      months: 1,
      paidAt: new Date().toISOString(),
      startsAt: inDays(10),
      planEndsAt: Timestamp.fromMillis(inDays(10).toMillis() + 30 * DAY),
      createdAt: Timestamp.now(),
    })
    await database
      .doc(`referralShares/${id}`)
      .set({ buyer: buyer.uid, referrer: 'x', status: 'holding' })

    const request = { uid: buyer.uid, orderId: id }
    const first = await call('staffRevokePlus', owner.token, request)
    assert.equal(first.status, 200)
    assert.ok(first.result.deliveries[0].refundedAt)
    const after = await get(`users/${buyer.uid}`)
    assert.equal(after.plan, 'plus')
    const left = endsAt.toMillis() - 30 * DAY
    assert.ok(Math.abs(after.planEndsAt.toMillis() - left) < 1000)
    assert.equal((await get(`referralShares/${id}`)).status, 'void')

    await call('staffRevokePlus', owner.token, request)
    const again = await get(`users/${buyer.uid}`)
    assert.ok(again.planEndsAt.isEqual(after.planEndsAt))
  })

  test('ends Plus when nothing is left, for an order without startsAt', async () => {
    const end = new Date()
    end.setUTCMonth(end.getUTCMonth() + 1)
    const planEndsAt = Timestamp.fromDate(end)
    const buyer = await signUp('refund-old@example.com', {
      plan: 'plus',
      planEndsAt,
    })
    const id = orderId('e')
    await database.doc(`plusDeliveries/${id}`).set({
      uid: buyer.uid,
      months: 1,
      paidAt: new Date().toISOString(),
      planEndsAt,
      createdAt: Timestamp.now(),
    })
    await database
      .doc(`referralShares/${id}`)
      .set({ buyer: buyer.uid, referrer: 'x', status: 'paid' })
    await call('staffRevokePlus', owner.token, { uid: buyer.uid, orderId: id })
    assert.equal((await get(`users/${buyer.uid}`)).plan, undefined)
    // Money already transferred to the inviter stays recorded as paid.
    assert.equal((await get(`referralShares/${id}`)).status, 'paid')
  })

  test('refuses an admin, and an order of someone else', async () => {
    const admin = await signUp('refund-admin@example.com', {})
    await database.doc(`staff/${admin.uid}`).set({ role: 'admin' })
    const planEndsAt = inDays(20)
    const buyer = await signUp('refund-refused@example.com', {
      plan: 'plus',
      planEndsAt,
    })
    const id = orderId('f')
    await database
      .doc(`plusDeliveries/${id}`)
      .set({ uid: buyer.uid, months: 1, planEndsAt })
    const byAdmin = await call('staffRevokePlus', admin.token, {
      uid: buyer.uid,
      orderId: id,
    })
    assert.equal(byAdmin.status, 403)
    const wrong = await call('staffRevokePlus', owner.token, {
      uid: admin.uid,
      orderId: id,
    })
    assert.equal(wrong.status, 404)
    assert.ok((await get(`users/${buyer.uid}`)).planEndsAt.isEqual(planEndsAt))
  })
})

describe('email before Plus ends', () => {
  test('goes once to buyers in their last week, and again after a failure', async () => {
    const plus = (days, more = {}) => ({
      plan: 'plus',
      planEndsAt: inDays(days),
      ...more,
    })
    const people = {
      soon: await signUp('soon@example.com', plus(5, { language: 'id' })),
      later: await signUp('later@example.com', plus(20)),
      gift: await signUp('gift@example.com', plus(5)),
      refunded: await signUp('refunded@example.com', plus(5)),
    }
    for (const [name, { uid }] of Object.entries(people))
      if (name !== 'gift')
        await database.doc(`plusDeliveries/remind-${name}`).set({
          uid,
          months: 1,
          ...(name === 'refunded' && { refundedAt: Timestamp.now() }),
        })

    const sent = []
    const send = (isAccepted) => async (email) => {
      sent.push(email)
      return isAccepted
    }
    await remindPlusEnding(send(false))
    await remindPlusEnding(send(true))
    await remindPlusEnding(send(true))
    assert.deepEqual(
      sent.map(({ to }) => to),
      ['soon@example.com', 'soon@example.com'],
    )
    assert.match(sent[0].subject, /berakhir \d+ \p{L}+ \d{4}$/u)

    // Bought again: the new end gets its own email.
    await database
      .doc(`users/${people.soon.uid}`)
      .update({ planEndsAt: inDays(6) })
    await remindPlusEnding(send(true))
    assert.equal(sent.length, 3)
  })
})

describe('last access in the account list', () => {
  test('a renewed session counts, a sign-in alone stays as it was', async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 1100))
    const owner = await signUp('access-owner@example.com', {})
    await database.doc(`staff/${owner.uid}`).set({ role: 'owner' })
    const stays = await signUp('access-stays@example.com', {})
    await pause()
    const later = await signUp('access-later@example.com', {})
    await pause()
    const renewed = await fetch(
      'http://127.0.0.1:9099/securetoken.googleapis.com/v1/token?key=fake',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: stays.refreshToken,
        }),
      },
    )
    assert.equal(renewed.status, 200)

    const { status, result } = await call('staffListAccounts', owner.token, {
      sort: 'recent',
      limit: 50,
      search: 'access-',
    })
    assert.equal(status, 200)
    const uids = result.accounts.map((account) => account.uid)
    assert.ok(uids.indexOf(stays.uid) < uids.indexOf(later.uid))
    const account = result.accounts.find(({ uid }) => uid === stays.uid)
    assert.ok(new Date(account.lastAccessAt) > new Date(account.lastSignInAt))
  })
})
