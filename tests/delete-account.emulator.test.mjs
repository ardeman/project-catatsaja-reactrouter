// Deleting an account, against the Auth, Firestore and Functions emulators:
// everything of the person's goes, and nothing of anyone else's. Run via
// `pnpm test:functions`.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'

const PROJECT = 'demo-catatsaja'
const CALL = `http://127.0.0.1:5001/${PROJECT}/asia-southeast2/deleteAccount`
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'

let database
let finishDeletedAccounts
before(async () => {
  await import('../functions/lib/setup.js')
  const functions = await import('../functions/lib/delete-account.js')
  finishDeletedAccounts = functions.finishDeletedAccounts
  const { createRequire } = await import('node:module')
  const load = createRequire(
    new URL('../functions/package.json', import.meta.url),
  )
  database = load('firebase-admin/firestore').getFirestore()
})

const signUp = async (email) => {
  const response = await fetch(`${AUTH}/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'password123',
      returnSecureToken: true,
    }),
  })
  const { localId: uid, idToken: token } = await response.json()
  return { uid, token, email }
}

const userExists = async (uid) => {
  const response = await fetch(`${AUTH}/projects/${PROJECT}/accounts:lookup`, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer owner',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ localId: [uid] }),
  })
  const { users = [] } = await response.json()
  return users.length === 1
}

const call = async (token) => {
  const response = await fetch(CALL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ data: null }),
  })
  return response.status
}

// The same person, signed in an hour ago (the emulators don't check
// signatures).
const signedInLongAgo = (token) => {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'))
  payload.auth_time -= 3600
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`
}

const item = (owner, people = [], more = {}) => ({
  owner,
  title: 'x',
  permissions: { read: [owner, ...people], write: [owner, ...people] },
  updatedAt: 1,
  ...more,
})
const exists = async (path) => {
  const snapshot = await database.doc(path).get()
  return snapshot.exists
}
const setAll = async (documents) => {
  for (const [path, data] of Object.entries(documents))
    await database.doc(path).set(data)
}

describe('deleteAccount', () => {
  test('refuses strangers, an old sign-in and staff', async () => {
    const { uid, token } = await signUp('refused@example.com')
    await setAll({ [`users/${uid}`]: { email: 'refused@example.com' } })
    assert.equal(await call(), 401)
    assert.equal(await call(signedInLongAgo(token)), 401)
    await setAll({ [`staff/${uid}`]: { role: 'admin' } })
    assert.equal(await call(token), 400)
    assert.ok(await exists(`users/${uid}`))
    assert.ok(await userExists(uid))
  })

  test('removes everything of theirs, and nothing of others', async () => {
    const ana = await signUp('ana-delete@example.com')
    const budi = await signUp('budi-delete@example.com')
    const own = {
      [`users/${ana.uid}`]: { email: ana.email },
      [`users/${ana.uid}/keys/main`]: { sealed: 'x' },
      [`users/${ana.uid}/currencies/idr`]: { code: 'IDR' },
      [`users/${ana.uid}/pushTokens/phone`]: { token: 'x' },
      [`userLookup/${ana.email}`]: { uid: ana.uid },
      'notes/ana': item(ana.uid, [budi.uid]),
      'tasks/ana': item(ana.uid, [], { deletedAt: 1 }),
      'tasks/ana/pushSchedule/one': { kind: 'task' },
      'finances/ana': item(ana.uid),
      'finances/ana/months/2026-12': { month: '2026-12', content: [] },
      'healthLogs/ana': item(ana.uid),
      'pendingInvites/from': { owner: ana.uid, email: 'x@example.com' },
      'pendingInvites/to': { owner: budi.uid, email: ana.email },
      'feedback/ana': { uid: ana.uid },
      'feedback/ana/images/0': { data: 'x' },
      'referralCodes/ANA': { uid: ana.uid },
      [`aiUsage/${ana.uid}`]: { total: 1 },
      [`plusTrials/${ana.uid}`]: { grantedAt: 1 },
      [`plusReminders/${ana.uid}`]: { endsAt: 1 },
    }
    const kept = {
      [`userLookup/${budi.email}`]: { uid: budi.uid },
      'notes/budi': item(budi.uid),
      'finances/budi': item(budi.uid),
      'finances/budi/months/2026-12': { month: '2026-12', content: [] },
      'plusDeliveries/order': { uid: ana.uid, months: 1 },
    }
    const shared = item(budi.uid, [ana.uid], {
      pinnedBy: [ana.uid, budi.uid],
      keys: { [ana.uid]: 'a', [budi.uid]: 'b' },
    })
    const invited = item(budi.uid, [], {
      invites: { read: [ana.uid], write: [ana.uid] },
    })
    await setAll({
      ...own,
      ...kept,
      [`users/${budi.uid}`]: { email: budi.email, referredBy: ana.uid },
      'notes/shared': shared,
      'tasks/invited': invited,
    })

    assert.equal(await call(ana.token), 200)

    for (const path of Object.keys(own))
      assert.equal(await exists(path), false, path)
    assert.equal(await userExists(ana.uid), false)
    for (const [path, data] of Object.entries(kept)) {
      const snapshot = await database.doc(path).get()
      assert.deepEqual(snapshot.data(), data, path)
    }
    assert.ok(await userExists(budi.uid))
    const profile = await database.doc(`users/${budi.uid}`).get()
    assert.equal(profile.get('referredBy'), undefined)
    assert.equal(profile.get('email'), budi.email)

    const left = await database.doc('notes/shared').get()
    assert.deepEqual(
      left.data(),
      item(budi.uid, [], { pinnedBy: [budi.uid], keys: { [budi.uid]: 'b' } }),
    )
    const declined = await database.doc('tasks/invited').get()
    assert.deepEqual(
      declined.data(),
      item(budi.uid, [], { invites: { read: [], write: [] } }),
    )

    // Another device, still signed in, puts the profile back: the daily run
    // removes it, but not before that device's sign-in has run out.
    await setAll({ [`users/${ana.uid}`]: { email: ana.email } })
    await finishDeletedAccounts()
    assert.ok(await exists(`users/${ana.uid}`))
    await database
      .doc(`deletedAccounts/${ana.uid}`)
      .update({ requestedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) })
    await finishDeletedAccounts()
    assert.equal(await exists(`users/${ana.uid}`), false)
    assert.equal(await exists(`deletedAccounts/${ana.uid}`), false)
    assert.ok(await exists('notes/budi'))
  })
})
