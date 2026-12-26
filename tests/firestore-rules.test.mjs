// Tests for firestore.rules, run against the local emulator:
//   pnpm test:rules
// Each shared collection (notes, tasks, finances, health logs) must allow
// exactly the updates in `canUpdateShared` and refuse the rest.

import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import firebase from 'firebase/compat/app'
import 'firebase/compat/firestore'

const OWNER = 'owner'
const WRITER = 'writer'
const READER = 'reader'
const STRANGER = 'stranger'
const UNREGISTERED = 'unregistered'

let environment

before(async () => {
  environment = await initializeTestEnvironment({
    projectId: 'demo-catatsaja',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})

after(async () => {
  await environment?.cleanup()
})

// Everyone but UNREGISTERED has a profile (creating needs one).
beforeEach(async () => {
  await environment.clearFirestore()
  await environment.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore()
    for (const uid of [OWNER, WRITER, READER, STRANGER])
      await database
        .collection('users')
        .doc(uid)
        .set({ uid, email: `${uid}@example.com` })
  })
})

// Signed in as `uid` (with `uid@example.com` as the sign-in email), or
// signed out.
const as = (uid) =>
  uid
    ? environment
        .authenticatedContext(uid, { email: `${uid}@example.com` })
        .firestore()
    : environment.unauthenticatedContext().firestore()

const seed = async (path, data) =>
  environment.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(path).set(data)
  })

describe('users', () => {
  test('signed-in people can read profiles, signed-out people cannot', async () => {
    await assertSucceeds(as(STRANGER).doc(`users/${OWNER}`).get())
    await assertFails(as().doc(`users/${OWNER}`).get())
  })

  test('profiles cannot be listed, so nobody can download every email', async () => {
    await assertFails(as(STRANGER).collection('users').get())
    await assertFails(
      as(STRANGER)
        .collection('users')
        .where('email', '==', `${OWNER}@example.com`)
        .get(),
    )
  })

  test('only the person writes their own profile', async () => {
    await assertSucceeds(
      as(OWNER).doc(`users/${OWNER}`).update({ displayName: 'Me' }),
    )
    await assertFails(
      as(STRANGER).doc(`users/${OWNER}`).update({ displayName: 'Hacked' }),
    )
  })

  test('Plus delivery records are server-only', async () => {
    const path = 'plusDeliveries/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    await assertFails(as(OWNER).doc(path).set({ uid: OWNER, months: 1 }))
    await seed(path, { uid: OWNER, months: 1 })
    await assertFails(as(OWNER).doc(path).get())
    await assertFails(as(OWNER).doc(path).delete())
  })

  test('Plus reminder records are server-only', async () => {
    const path = `plusReminders/${OWNER}`
    await assertFails(as(OWNER).doc(path).set({ endsAt: new Date() }))
    await seed(path, { endsAt: new Date() })
    await assertFails(as(OWNER).doc(path).get())
    await assertFails(as(OWNER).doc(path).delete())
  })

  test('AI usage counts are server-only', async () => {
    const path = `aiUsage/${OWNER}`
    await assertFails(as(OWNER).doc(path).set({ total: 1 }))
    await seed(path, { total: 1, month: '2026-12', monthCount: 1 })
    await assertFails(as(OWNER).doc(path).get())
    await assertFails(as(STRANGER).doc(path).get())
    await assertFails(as(OWNER).doc(path).delete())

    const dailyPath = 'aiUsageDaily/2026-12-21'
    await assertFails(as(OWNER).doc(dailyPath).set({ count: 1 }))
    await seed(dailyPath, { count: 1 })
    await assertFails(as(OWNER).doc(dailyPath).get())
    await assertFails(as(STRANGER).doc(dailyPath).get())
    await assertFails(as(OWNER).doc(dailyPath).delete())
  })

  test('nobody gives themselves Plus or changes when it ends', async () => {
    const plan = { plan: 'plus', planEndsAt: new Date('2099-01-01') }
    await assertFails(as(OWNER).doc(`users/${OWNER}`).update(plan))
    await assertFails(
      as(UNREGISTERED)
        .doc(`users/${UNREGISTERED}`)
        .set({ uid: UNREGISTERED, ...plan }),
    )
    await assertSucceeds(
      as(UNREGISTERED).doc(`users/${UNREGISTERED}`).set({ uid: UNREGISTERED }),
    )

    // Given by the server: the rest of the profile can still change, and
    // the plan can't be extended or removed.
    await seed(`users/${OWNER}`, {
      uid: OWNER,
      plan: 'plus',
      planEndsAt: new Date('2026-01-01'),
    })
    await assertSucceeds(
      as(OWNER).doc(`users/${OWNER}`).update({ displayName: 'Me' }),
    )
    await assertFails(
      as(OWNER)
        .doc(`users/${OWNER}`)
        .update({ planEndsAt: new Date('2099-01-01') }),
    )
    await assertFails(
      as(OWNER)
        .doc(`users/${OWNER}`)
        .update({ plan: firebase.firestore.FieldValue.delete() }),
    )
    await assertFails(
      as(OWNER).doc(`users/${OWNER}`).update({ plusTrial: true }),
    )
    await assertFails(
      as(UNREGISTERED)
        .doc(`users/${UNREGISTERED}`)
        .set({ uid: UNREGISTERED, plusTrial: true }),
    )
    await assertSucceeds(
      as(OWNER).doc(`users/${OWNER}`).update({ lookOnboardingDone: true }),
    )
  })

  test('a new account may carry an invite code, and nobody writes referral fields', async () => {
    await assertSucceeds(
      as(UNREGISTERED)
        .doc(`users/${UNREGISTERED}`)
        .set({ uid: UNREGISTERED, inviteCode: 'ABCD2345' }),
    )
    await assertFails(
      as('new-referral')
        .doc('users/new-referral')
        .set({ uid: 'new-referral', referredBy: OWNER }),
    )
    await assertFails(
      as(OWNER).doc(`users/${OWNER}`).update({ inviteCode: 'ABCD2345' }),
    )
    await assertFails(
      as(OWNER).doc(`users/${OWNER}`).update({ referralCode: 'ABCD2345' }),
    )
    await assertFails(
      as(OWNER).doc(`users/${OWNER}`).update({ referredBy: STRANGER }),
    )
  })

  test('reports are readable by their sender and staff, and never written by the app', async () => {
    const path = 'feedback/report-1'
    await assertFails(
      as(OWNER).doc(path).set({ uid: OWNER, status: 'open', title: 'Bug' }),
    )
    await seed(path, {
      uid: OWNER,
      status: 'open',
      title: 'Bug',
      kind: 'issue',
    })
    await seed('feedback/report-1/images/0', {
      data: 'abc',
      contentType: 'image/jpeg',
    })
    await seed(`staff/${WRITER}`, { role: 'admin' })
    await assertSucceeds(as(OWNER).doc(path).get())
    await assertSucceeds(as(WRITER).doc(path).get())
    await assertSucceeds(as(WRITER).doc('feedback/report-1/images/0').get())
    await assertFails(as(READER).doc(path).get())
    await assertFails(as(READER).doc('feedback/report-1/images/0').get())
    await assertFails(as(OWNER).doc(path).update({ status: 'valid' }))
  })

  test('referral codes, rewards and shares are server-only', async () => {
    for (const path of [
      'referralCodes/ABCD2345',
      `referralRewards/${OWNER}`,
      'referralShares/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    ]) {
      await assertFails(as(OWNER).doc(path).set({ uid: OWNER }))
      await seed(path, { uid: OWNER })
      await assertFails(as(OWNER).doc(path).get())
      await assertFails(as(OWNER).doc(path).delete())
    }
  })

  test('Plus trial records are server-only', async () => {
    const path = `plusTrials/${OWNER}`
    await assertFails(as(OWNER).doc(path).set({ grantedAt: new Date() }))
    await seed(path, { grantedAt: new Date() })
    await assertFails(as(OWNER).doc(path).get())
    await assertFails(as(OWNER).doc(path).delete())
  })

  test('the sealed private key is private to its owner', async () => {
    const path = `users/${OWNER}/keys/main`
    await assertSucceeds(as(OWNER).doc(path).set({ v: 1, publicKey: 'pk' }))
    await assertSucceeds(as(OWNER).doc(path).get())
    await assertFails(as(STRANGER).doc(path).get())
    await assertFails(as(STRANGER).doc(path).set({ v: 1 }))
  })

  test('who someone blocked is private to them', async () => {
    await seed(`users/${OWNER}/blocked/${STRANGER}`, { blockedAt: new Date() })
    await assertSucceeds(
      as(OWNER).doc(`users/${OWNER}/blocked/${STRANGER}`).get(),
    )
    await assertSucceeds(
      as(OWNER)
        .doc(`users/${OWNER}/blocked/${READER}`)
        .set({ blockedAt: new Date() }),
    )
    await assertFails(
      as(STRANGER).doc(`users/${OWNER}/blocked/${STRANGER}`).get(),
    )
    await assertFails(as(STRANGER).collection(`users/${OWNER}/blocked`).get())
    await assertFails(
      as(STRANGER).doc(`users/${OWNER}/blocked/${STRANGER}`).delete(),
    )
  })

  test('push tokens are private to their owner and keep their shape', async () => {
    const path = `users/${OWNER}/pushTokens/device`
    const token = { token: 'abc', lang: 'en', updatedAt: new Date() }
    await assertSucceeds(as(OWNER).doc(path).set(token))
    await assertSucceeds(as(OWNER).doc(path).get())
    await assertSucceeds(
      as(OWNER)
        .doc(path)
        .set({ ...token, lang: 'id' }),
    )
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...token, lang: 'fr' }),
    )
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...token, token: '' }),
    )
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...token, title: 'x' }),
    )
    await assertFails(as(OWNER).doc(path).set({ token: 'abc', lang: 'en' }))
    await assertFails(as(STRANGER).doc(path).get())
    await assertFails(
      as(STRANGER).collection(`users/${OWNER}/pushTokens`).get(),
    )
    await assertFails(as(STRANGER).doc(path).set(token))
    await assertFails(
      as(STRANGER).doc(`users/${OWNER}/pushTokens/other`).set(token),
    )
    await assertFails(as(STRANGER).doc(path).delete())
    await assertSucceeds(as(OWNER).doc(path).delete())
  })

  test("anyone signed in reads a device's push key; only its owner writes it", async () => {
    const path = `users/${OWNER}/pushKeys/device`
    const key = { publicKey: 'BAbc', updatedAt: new Date() }
    await assertSucceeds(as(OWNER).doc(path).set(key))
    await assertSucceeds(
      as(OWNER)
        .doc(path)
        .set({ ...key, lang: 'id' }),
    )
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...key, lang: 'fr' }),
    )
    await assertSucceeds(
      as(STRANGER).collection(`users/${OWNER}/pushKeys`).get(),
    )
    await assertFails(as().doc(path).get())
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...key, publicKey: '' }),
    )
    await assertFails(
      as(OWNER)
        .doc(path)
        .set({ ...key, token: 'abc' }),
    )
    await assertFails(as(STRANGER).doc(path).set(key))
    await assertFails(as(STRANGER).doc(path).delete())
    await assertSucceeds(as(OWNER).doc(path).delete())
  })

  test('currencies are private to their owner', async () => {
    const path = `users/${OWNER}/currencies/usd`
    await assertSucceeds(as(OWNER).doc(path).set({ code: 'USD' }))
    await assertSucceeds(as(OWNER).doc(path).get())
    await assertFails(as(STRANGER).doc(path).get())
    await assertFails(as(STRANGER).doc(path).set({ code: 'EUR' }))
  })
})

describe('userLookup', () => {
  const mine = `userLookup/${OWNER}@example.com`

  test('people file their own sign-in email, pointing at themselves', async () => {
    await assertSucceeds(as(OWNER).doc(mine).set({ uid: OWNER }))
    await assertFails(as(OWNER).doc(mine).set({ uid: STRANGER }))
    await assertFails(
      as(OWNER).doc(`userLookup/${STRANGER}@example.com`).set({ uid: OWNER }),
    )
    await assertFails(
      as(OWNER).doc(mine).set({ uid: OWNER, displayName: 'extra field' }),
    )
  })

  test('anyone signed in reads one entry; nobody lists them', async () => {
    await seed(mine, { uid: OWNER })
    await assertSucceeds(as(STRANGER).doc(mine).get())
    await assertFails(as().doc(mine).get())
    await assertFails(as(STRANGER).collection('userLookup').get())
  })

  test('only the person removes their entry', async () => {
    await seed(mine, { uid: OWNER })
    await assertFails(as(STRANGER).doc(mine).delete())
    await assertSucceeds(as(OWNER).doc(mine).delete())
  })
})

describe('pendingInvites', () => {
  const email = 'new.person@example.com'
  const id = `pendingInvites/notes_n1_${email}`
  const invite = (overrides = {}) => ({
    owner: OWNER,
    email,
    collection: 'notes',
    item: 'n1',
    permission: 'read',
    lang: 'id',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    ...overrides,
  })
  const stored = (overrides = {}) => ({
    ...invite(),
    createdAt: new Date(),
    ...overrides,
  })
  // Signed in with the invited address, verified or not, without a profile
  // yet (a new account).
  const asInvitee = (isVerified = true, address = email) =>
    environment
      .authenticatedContext('newcomer', {
        email: address,
        email_verified: isVerified,
      })
      .firestore()

  beforeEach(async () => {
    await seed('notes/n1', {
      title: 'A note',
      owner: OWNER,
      permissions: { read: [OWNER, READER], write: [OWNER] },
    })
  })

  test("the item's owner files one per item and email", async () => {
    await assertSucceeds(as(OWNER).doc(id).set(invite()))
    await assertSucceeds(
      as(OWNER)
        .doc(`pendingInvites/notes_n1_other@example.com`)
        .set(invite({ email: 'other@example.com', permission: 'write' })),
    )
  })

  test('nobody files one for an item they do not own, or for someone else', async () => {
    await assertFails(
      as(READER)
        .doc(id)
        .set(invite({ owner: READER })),
    )
    await assertFails(
      as(STRANGER)
        .doc(id)
        .set(invite({ owner: STRANGER })),
    )
    await assertFails(as(STRANGER).doc(id).set(invite()))
    await assertFails(as(UNREGISTERED).doc(id).set(invite()))
  })

  test('it keeps its shape: id, email, access, kind and language', async () => {
    await assertFails(as(OWNER).doc('pendingInvites/notes_n1_x').set(invite()))
    await assertFails(
      as(OWNER)
        .doc(`pendingInvites/notes_n1_New.Person@example.com`)
        .set(invite({ email: 'New.Person@example.com' })),
    )
    await assertFails(
      as(OWNER)
        .doc('pendingInvites/notes_n1_not-an-email')
        .set(invite({ email: 'not-an-email' })),
    )
    await assertFails(
      as(OWNER)
        .doc(`pendingInvites/notes_n1_${OWNER}@example.com`)
        .set(invite({ email: `${OWNER}@example.com` })),
    )
    await assertFails(
      as(OWNER)
        .doc(id)
        .set(invite({ permission: 'delete' })),
    )
    await assertFails(
      as(OWNER)
        .doc(id)
        .set(invite({ lang: 'fr' })),
    )
    await assertFails(
      as(OWNER)
        .doc(`pendingInvites/groups_n1_${email}`)
        .set(invite({ collection: 'groups' })),
    )
    await assertFails(
      as(OWNER)
        .doc(id)
        .set(invite({ uid: STRANGER })),
    )
    await assertFails(
      as(OWNER)
        .doc(id)
        .set(invite({ emailStatus: 'sent' })),
    )
    await assertFails(
      as(OWNER)
        .doc(id)
        .set(invite({ createdAt: new Date(0) })),
    )
  })

  test('an item in the trash takes no new ones', async () => {
    await seed('notes/n1', {
      title: 'A note',
      owner: OWNER,
      permissions: { read: [OWNER], write: [OWNER] },
      deletedAt: new Date(),
    })
    await assertFails(as(OWNER).doc(id).set(invite()))
  })

  test('the owner reads, changes the access of and cancels their own', async () => {
    await seed(id, stored())
    await assertSucceeds(as(OWNER).doc(id).get())
    await assertSucceeds(
      as(OWNER).collection('pendingInvites').where('owner', '==', OWNER).get(),
    )
    await assertSucceeds(as(OWNER).doc(id).update({ permission: 'write' }))
    await assertFails(as(OWNER).doc(id).update({ permission: 'delete' }))
    await assertFails(as(OWNER).doc(id).update({ email: 'x@example.com' }))
    await assertFails(as(OWNER).doc(id).update({ uid: OWNER }))
    await assertFails(as(OWNER).doc(id).update({ emailStatus: 'sent' }))
    await assertSucceeds(as(OWNER).doc(id).delete())
  })

  test('others neither read, list, change nor cancel them', async () => {
    await seed(id, stored())
    for (const uid of [READER, STRANGER]) {
      await assertFails(as(uid).doc(id).get())
      await assertFails(as(uid).collection('pendingInvites').get())
      await assertFails(as(uid).doc(id).update({ permission: 'write' }))
      await assertFails(as(uid).doc(id).delete())
    }
    await assertFails(as().doc(id).get())
  })

  test('whoever signs in with the verified address finds it and puts their id on it', async () => {
    await seed(id, stored())
    await assertSucceeds(
      asInvitee()
        .collection('pendingInvites')
        .where('email', '==', email)
        .get(),
    )
    await assertSucceeds(asInvitee().doc(id).update({ uid: 'newcomer' }))
  })

  test('claiming needs a verified address, their own id, once, and nothing else', async () => {
    await seed(id, stored())
    await assertFails(asInvitee(false).doc(id).get())
    await assertFails(asInvitee(false).doc(id).update({ uid: 'newcomer' }))
    await assertFails(
      asInvitee(true, 'someone.else@example.com').doc(id).update({
        uid: 'newcomer',
      }),
    )
    await assertFails(asInvitee().doc(id).update({ uid: STRANGER }))
    await assertFails(
      asInvitee().doc(id).update({ uid: 'newcomer', permission: 'write' }),
    )
    await assertFails(asInvitee().doc(id).delete())
    await seed(id, stored({ uid: STRANGER }))
    await assertFails(asInvitee().doc(id).update({ uid: 'newcomer' }))
  })

  test('the invite email limits are server-only', async () => {
    for (const path of [
      `inviteEmailSenders/${OWNER}`,
      'inviteEmailAddresses/abc',
    ]) {
      await seed(path, { day: '2026-12-22', count: 1 })
      await assertFails(as(OWNER).doc(path).get())
      await assertFails(
        as(OWNER).doc(path).set({ day: '2026-12-22', count: 0 }),
      )
      await assertFails(as(OWNER).doc(path).delete())
    }
  })
})

describe('config', () => {
  test('everyone reads it, signed in or not', async () => {
    await seed('config/app', { maintenance: false })
    await assertSucceeds(as(STRANGER).doc('config/app').get())
    await assertSucceeds(as().doc('config/app').get())
  })

  test('nobody writes it from the app', async () => {
    await seed('config/app', { maintenance: false })
    await assertFails(as(OWNER).doc('config/app').update({ maintenance: true }))
    await assertFails(as().doc('config/app').set({ maintenance: true }))
    await assertFails(as(OWNER).doc('config/other').set({ maintenance: true }))
  })

  test('site staff still cannot write it from the app', async () => {
    await seed('config/app', { maintenance: false })
    await seed(`staff/${OWNER}`, { role: 'owner' })
    await assertFails(as(OWNER).doc('config/app').update({ maintenance: true }))
  })
})

describe('staff', () => {
  const SITE_OWNER = OWNER
  const SITE_ADMIN = WRITER

  beforeEach(async () => {
    await seed(`staff/${SITE_OWNER}`, {
      role: 'owner',
      email: `${SITE_OWNER}@example.com`,
    })
    await seed(`staff/${SITE_ADMIN}`, {
      role: 'admin',
      email: `${SITE_ADMIN}@example.com`,
    })
  })

  test('a person reads their own staff entry, and a missing one', async () => {
    await assertSucceeds(as(SITE_OWNER).doc(`staff/${SITE_OWNER}`).get())
    await assertSucceeds(as(SITE_ADMIN).doc(`staff/${SITE_ADMIN}`).get())
    await assertSucceeds(as(STRANGER).doc(`staff/${STRANGER}`).get())
    await assertFails(as().doc(`staff/${SITE_OWNER}`).get())
  })

  test("nobody reads someone else's staff entry, except the owner listing them", async () => {
    await assertFails(as(STRANGER).doc(`staff/${SITE_OWNER}`).get())
    await assertFails(as(SITE_ADMIN).doc(`staff/${SITE_OWNER}`).get())
    await assertSucceeds(as(SITE_OWNER).doc(`staff/${SITE_ADMIN}`).get())
    await assertSucceeds(as(SITE_OWNER).collection('staff').get())
    await assertFails(as(SITE_ADMIN).collection('staff').get())
    await assertFails(as(STRANGER).collection('staff').get())
  })

  test('nobody writes staff from the app, including the owner', async () => {
    await assertFails(
      as(SITE_OWNER).doc(`staff/${STRANGER}`).set({ role: 'admin' }),
    )
    await assertFails(
      as(SITE_ADMIN).doc(`staff/${SITE_ADMIN}`).update({ role: 'owner' }),
    )
    await assertFails(
      as(STRANGER).doc(`staff/${STRANGER}`).set({ role: 'owner' }),
    )
    await assertFails(as(SITE_OWNER).doc(`staff/${SITE_ADMIN}`).delete())
  })

  test('only the owner reads the staff audit, and nobody writes it', async () => {
    await seed('staffAudit/a1', { action: 'plus.grant', actor: SITE_OWNER })
    await assertSucceeds(as(SITE_OWNER).doc('staffAudit/a1').get())
    await assertSucceeds(as(SITE_OWNER).collection('staffAudit').get())
    await assertFails(as(SITE_ADMIN).doc('staffAudit/a1').get())
    await assertFails(as(STRANGER).collection('staffAudit').get())
    await assertFails(
      as(SITE_OWNER).doc('staffAudit/a2').set({ action: 'plus.grant' }),
    )
  })

  test('site staff still cannot list profiles', async () => {
    await assertFails(as(SITE_OWNER).collection('users').get())
    await assertFails(as(SITE_ADMIN).collection('users').get())
  })
})

describe('collections that are not part of the app', () => {
  test('groups are refused', async () => {
    await seed('groups/g1', {
      owner: OWNER,
      permissions: { read: [OWNER], write: [OWNER] },
    })
    await assertFails(as(OWNER).doc('groups/g1').get())
    await assertFails(as(OWNER).collection('groups').add({ owner: OWNER }))
  })
})

// The fields a writer may change in each shared collection.
const collections = {
  notes: { title: 'A note', content: 'Text', cardStyle: {} },
  tasks: { title: 'A list', content: [], cardStyle: {} },
  finances: {
    title: 'A book',
    currency: {},
    accounts: [],
    categoryGroups: [],
    budgets: [],
    goals: [],
    payday: 25,
    keywords: [],
    recurring: [],
    summary: {},
    cardStyle: {},
  },
  healthLogs: {
    name: 'Me',
    birthDate: '1990-01-01',
    sex: 'female',
    calorieTarget: null,
    content: [],
    reminders: [],
    medications: [],
    doseLog: [],
    cardStyle: {},
  },
}

// Stored with each document but not changed by writers.
const fixed = { finances: { entryStore: 2 } }

for (const [collection, fields] of Object.entries(collections)) {
  const path = `${collection}/doc`
  const content = { ...fields, ...fixed[collection] }
  const shared = {
    ...content,
    owner: OWNER,
    permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
    pinnedBy: [],
  }
  // A text field every collection has (a title or a name). Writes use a new
  // value: writing the current one changes nothing, which Firestore allows.
  const firstField = Object.keys(content)[0]

  describe(collection, () => {
    test('a registered person creates their own', async () => {
      await assertSucceeds(
        as(OWNER)
          .collection(collection)
          .add({
            ...content,
            owner: OWNER,
            permissions: { read: [OWNER], write: [OWNER] },
          }),
      )
    })

    test('creating is refused without a profile, for someone else, or without access', async () => {
      await assertFails(
        as(UNREGISTERED)
          .collection(collection)
          .add({
            ...content,
            owner: UNREGISTERED,
            permissions: { read: [UNREGISTERED], write: [UNREGISTERED] },
          }),
      )
      await assertFails(
        as(OWNER)
          .collection(collection)
          .add({
            ...content,
            owner: STRANGER,
            permissions: { read: [OWNER], write: [OWNER] },
          }),
      )
      await assertFails(
        as(OWNER)
          .collection(collection)
          .add({
            ...content,
            owner: OWNER,
            permissions: { read: [], write: [] },
          }),
      )
      // Others join by accepting an invitation, never from the start.
      await assertFails(
        as(OWNER)
          .collection(collection)
          .add({
            ...content,
            owner: OWNER,
            permissions: { read: [OWNER, READER], write: [OWNER] },
          }),
      )
      await assertFails(
        as(OWNER)
          .collection(collection)
          .add({
            ...content,
            owner: OWNER,
            permissions: { read: [OWNER], write: [OWNER] },
            invites: { read: [READER], write: [] },
          }),
      )
    })

    test('people it is shared with read it; nobody else does', async () => {
      await seed(path, shared)
      for (const uid of [OWNER, WRITER, READER])
        await assertSucceeds(as(uid).doc(path).get())
      await assertFails(as(STRANGER).doc(path).get())
      await assertFails(as().doc(path).get())
    })

    test('lists only return what is shared with the person', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(READER)
          .collection(collection)
          .where('permissions.read', 'array-contains', READER)
          .get(),
      )
      await assertFails(as(STRANGER).collection(collection).get())
    })

    test('the owner changes anything but the owner', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(OWNER)
          .doc(path)
          .update({
            [firstField]: 'Changed',
            'permissions.read': [OWNER, READER],
            'permissions.write': [OWNER],
          }),
      )
      await assertFails(as(OWNER).doc(path).update({ owner: STRANGER }))
    })

    test('the owner moves it to the trash and back; a writer cannot', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(OWNER).doc(path).update({ deletedAt: new Date() }),
      )
      await assertSucceeds(
        as(OWNER)
          .doc(path)
          .update({ deletedAt: firebase.firestore.FieldValue.delete() }),
      )
      await assertFails(as(WRITER).doc(path).update({ deletedAt: new Date() }))
      await assertFails(as(READER).doc(path).update({ deletedAt: new Date() }))
    })

    test('a writer changes the content, not the sharing', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(WRITER)
          .doc(path)
          .update({ [firstField]: 'Changed', updatedAt: new Date() }),
      )
      await assertFails(
        as(WRITER)
          .doc(path)
          .update({ 'permissions.write': [OWNER, WRITER, READER] }),
      )
      await assertFails(as(WRITER).doc(path).update({ owner: WRITER }))
    })

    test('a writer changes every content field; a reader none', async () => {
      await seed(path, shared)
      for (const field of Object.keys(fields)) {
        const changed = Array.isArray(content[field])
          ? [{ id: 'changed' }]
          : `Changed ${field}`
        await assertSucceeds(
          as(WRITER)
            .doc(path)
            .update({ [field]: changed }),
        )
        await assertFails(
          as(READER)
            .doc(path)
            .update({ [field]: [{ id: 'reader' }] }),
        )
      }
    })

    test('a reader cannot change the content', async () => {
      await seed(path, shared)
      await assertFails(
        as(READER)
          .doc(path)
          .update({ [firstField]: 'Changed' }),
      )
      await assertFails(
        as(STRANGER)
          .doc(path)
          .update({ pinnedBy: [STRANGER] }),
      )
    })

    test('anyone with access pins for themselves only', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(READER)
          .doc(path)
          .update({ pinnedBy: [READER] }),
      )
      await assertFails(
        as(READER)
          .doc(path)
          .update({ pinnedBy: [READER, OWNER] }),
      )
      await assertFails(
        as(READER)
          .doc(path)
          .update({ pinnedBy: [READER], [firstField]: 'Changed' }),
      )
    })

    test('anyone with access archives for themselves only', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(READER)
          .doc(path)
          .update({ archivedBy: [READER] }),
      )
      await assertSucceeds(
        as(OWNER)
          .doc(path)
          .update({ archivedBy: [READER, OWNER] }),
      )
      // Only their own id: the others' archive stays as it is.
      await assertFails(
        as(WRITER)
          .doc(path)
          .update({ archivedBy: [WRITER] }),
      )
      await assertFails(
        as(READER)
          .doc(path)
          .update({ archivedBy: [READER, OWNER, WRITER] }),
      )
      // Taking it back out of their own archive.
      await assertSucceeds(
        as(READER)
          .doc(path)
          .update({ archivedBy: [OWNER] }),
      )
      await assertFails(
        as(READER)
          .doc(path)
          .update({ archivedBy: [READER, OWNER], pinnedBy: [READER] }),
      )
      await assertFails(
        as(STRANGER)
          .doc(path)
          .update({ archivedBy: [READER, OWNER, STRANGER] }),
      )
    })

    test('someone it is shared with leaves, and removes nobody else', async () => {
      await seed(path, shared)
      await assertSucceeds(
        as(READER)
          .doc(path)
          .update({
            permissions: { read: [OWNER, WRITER], write: [OWNER, WRITER] },
          }),
      )
      await seed(path, shared)
      await assertFails(
        as(READER)
          .doc(path)
          .update({
            permissions: { read: [OWNER, READER], write: [OWNER] },
          }),
      )
    })

    describe('encrypted', () => {
      const encrypted = {
        ...fixed[collection],
        owner: OWNER,
        permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
        pinnedBy: [],
        encrypted: { v: 1, iv: 'iv', ct: 'ct' },
        keys: { [OWNER]: 'k1', [WRITER]: 'k2', [READER]: 'k3' },
      }

      test('a writer changes the encrypted content, never plain text into it', async () => {
        await seed(path, encrypted)
        await assertSucceeds(
          as(WRITER)
            .doc(path)
            .update({
              encrypted: { v: 1, iv: 'iv2', ct: 'ct2' },
              updatedAt: new Date(),
            }),
        )
        await assertFails(
          as(WRITER)
            .doc(path)
            .update({ [firstField]: 'Readable' }),
        )
        await assertFails(as(WRITER).doc(path).update({ 'keys.stranger': 'k' }))
      })

      test("leaving removes your own key, and nobody else's", async () => {
        await seed(path, encrypted)
        await assertSucceeds(
          as(READER)
            .doc(path)
            .update({
              permissions: { read: [OWNER, WRITER], write: [OWNER, WRITER] },
              keys: { [OWNER]: 'k1', [WRITER]: 'k2' },
            }),
        )
        await seed(path, encrypted)
        await assertFails(
          as(READER)
            .doc(path)
            .update({
              permissions: { read: [OWNER, WRITER], write: [OWNER, WRITER] },
              keys: { [OWNER]: 'k1' },
            }),
        )
      })
    })

    describe('invitations', () => {
      const invitedAs = (access) => ({
        ...shared,
        invites: {
          read: [STRANGER],
          write: access === 'write' ? [STRANGER] : [],
        },
      })
      const members = [OWNER, WRITER, READER]

      describe('push notifications', () => {
        const message = (overrides = {}) => ({
          kind: 'invitation',
          to: STRANGER,
          from: OWNER,
          collection,
          item: path.split('/')[1],
          sealed: { device: 'sealed' },
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          ...overrides,
        })
        const invite = (uid, data, invites = [STRANGER]) => {
          const database = as(uid)
          const batch = database.batch()
          batch.update(database.doc(path), {
            invites: { read: invites, write: [] },
          })
          batch.set(database.collection('pushMessages').doc(), data)
          return batch.commit()
        }

        test('go with the invitation, to the person invited', async () => {
          await seed(path, shared)
          await assertSucceeds(invite(OWNER, message()))
        })

        test('are refused without a new invitation', async () => {
          await seed(path, shared)
          await assertFails(as(OWNER).collection('pushMessages').add(message()))
          await assertFails(invite(OWNER, message({ to: READER })))
          await seed(path, invitedAs('read'))
          await assertFails(invite(OWNER, message()))
        })

        test('are refused when someone else sends them or the shape is wrong', async () => {
          await seed(path, shared)
          await assertFails(invite(OWNER, message({ from: WRITER })))
          await assertFails(invite(OWNER, message({ kind: 'reminder' })))
          await assertFails(invite(OWNER, message({ title: 'Groceries' })))
          await assertFails(
            invite(OWNER, message({ collection: 'users', item: OWNER })),
          )
          await assertFails(
            invite(OWNER, message({ createdAt: new Date(2020, 0, 1) })),
          )
          await assertFails(
            invite(WRITER, message({ from: WRITER }), [STRANGER]),
          )
        })

        test('nobody reads or deletes them', async () => {
          await seed('pushMessages/one', message({ createdAt: new Date() }))
          for (const uid of [OWNER, STRANGER]) {
            await assertFails(as(uid).doc('pushMessages/one').get())
            await assertFails(as(uid).doc('pushMessages/one').delete())
          }
        })
      })

      test('the owner invites, and cannot give access directly', async () => {
        await seed(path, shared)
        await assertSucceeds(
          as(OWNER)
            .doc(path)
            .update({ invites: { read: [STRANGER], write: [] } }),
        )
        await assertFails(
          as(OWNER)
            .doc(path)
            .update({ 'permissions.read': [...members, STRANGER] }),
        )
        await assertFails(
          as(OWNER)
            .doc(path)
            .update({ 'permissions.write': [OWNER, WRITER, STRANGER] }),
        )
        // Making a reader a writer is still the owner's to do.
        await assertSucceeds(
          as(OWNER)
            .doc(path)
            .update({ 'permissions.write': [OWNER, WRITER, READER] }),
        )
      })

      test('someone invited reads it and finds it, but cannot change it', async () => {
        await seed(path, invitedAs('write'))
        await assertSucceeds(as(STRANGER).doc(path).get())
        await assertSucceeds(
          as(STRANGER)
            .collection(collection)
            .where('invites.read', 'array-contains', STRANGER)
            .get(),
        )
        await assertFails(
          as(STRANGER)
            .doc(path)
            .update({ [firstField]: 'Changed', updatedAt: new Date() }),
        )
        await assertFails(
          as(STRANGER)
            .doc(path)
            .update({ pinnedBy: [STRANGER] }),
        )
      })

      test('accepting gives exactly the access offered', async () => {
        await seed(path, invitedAs('read'))
        await assertFails(
          as(STRANGER)
            .doc(path)
            .update({
              'permissions.read': [...members, STRANGER],
              'permissions.write': [OWNER, WRITER, STRANGER],
              invites: { read: [], write: [] },
            }),
        )
        await assertFails(
          as(STRANGER)
            .doc(path)
            .update({
              'permissions.read': [...members, STRANGER],
              invites: { read: [], write: [] },
              [firstField]: 'Changed',
            }),
        )
        await assertSucceeds(
          as(STRANGER)
            .doc(path)
            .update({
              'permissions.read': [...members, STRANGER],
              invites: { read: [], write: [] },
            }),
        )

        await seed(path, invitedAs('write'))
        await assertSucceeds(
          as(STRANGER)
            .doc(path)
            .update({
              'permissions.read': [...members, STRANGER],
              'permissions.write': [OWNER, WRITER, STRANGER],
              invites: { read: [], write: [] },
            }),
        )
      })

      test('nobody accepts for someone else, or without an invitation', async () => {
        await seed(path, invitedAs('write'))
        await assertFails(
          as(UNREGISTERED)
            .doc(path)
            .update({ 'permissions.read': [...members, UNREGISTERED] }),
        )
        await assertFails(
          as(READER)
            .doc(path)
            .update({
              'permissions.read': [...members, STRANGER],
              invites: { read: [], write: [] },
            }),
        )
      })

      test('nobody can invite someone who blocked them', async () => {
        await seed(path, shared)
        await seed(`users/${STRANGER}/blocked/${OWNER}`, {
          blockedAt: new Date(),
        })
        await assertFails(
          as(OWNER)
            .doc(path)
            .update({ invites: { read: [STRANGER], write: [] } }),
        )
        // Only one new person at a time, so each can be checked.
        await assertFails(
          as(OWNER)
            .doc(path)
            .update({
              invites: { read: [UNREGISTERED, 'someone'], write: [] },
            }),
        )
        await assertSucceeds(
          as(OWNER)
            .doc(path)
            .update({ invites: { read: [UNREGISTERED], write: [] } }),
        )
      })

      test('declining removes the invitation and its key, nothing else', async () => {
        const encryptedInvite = {
          ...invitedAs('read'),
          encrypted: { v: 1, iv: 'iv', ct: 'ct' },
          keys: {
            [OWNER]: 'k1',
            [WRITER]: 'k2',
            [READER]: 'k3',
            [STRANGER]: 'k4',
          },
        }
        await seed(path, encryptedInvite)
        await assertFails(
          as(STRANGER)
            .doc(path)
            .update({
              invites: { read: [], write: [] },
              keys: { [OWNER]: 'k1' },
            }),
        )
        await assertSucceeds(
          as(STRANGER)
            .doc(path)
            .update({
              invites: { read: [], write: [] },
              keys: { [OWNER]: 'k1', [WRITER]: 'k2', [READER]: 'k3' },
            }),
        )
      })
    })

    test('only the owner deletes it', async () => {
      await seed(path, shared)
      await assertFails(as(WRITER).doc(path).delete())
      await assertSucceeds(as(OWNER).doc(path).delete())
    })
  })
}

// A book's entries moved into month documents (`finances/{id}/months`).
describe('finance months', () => {
  const book = 'finances/book'
  const people = {
    owner: OWNER,
    permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
    invites: { read: [STRANGER], write: [] },
    pinnedBy: [],
  }
  const plainBook = {
    ...people,
    title: 'A book',
    currency: {},
    accounts: [],
    summary: {},
  }
  const movedPlain = { ...plainBook, entryStore: 2 }
  const encryptedBook = {
    ...people,
    encrypted: { v: 1, iv: 'iv', ct: 'ct' },
    keys: { [OWNER]: 'k1', [WRITER]: 'k2', [READER]: 'k3' },
  }
  const movedEncrypted = { ...encryptedBook, entryStore: 2 }
  const month = { month: '2026-10', content: [{ id: 'e1' }] }
  const sealedMonth = { encrypted: { v: 1, iv: 'iv', ct: 'ct' } }

  test('readers read the months; strangers and people only invited do not', async () => {
    await seed(book, movedPlain)
    await seed(`${book}/months/2026-10`, month)
    await assertSucceeds(as(READER).doc(`${book}/months/2026-10`).get())
    await assertSucceeds(as(READER).collection(`${book}/months`).get())
    await assertFails(as(STRANGER).doc(`${book}/months/2026-10`).get())
    await assertFails(as(STRANGER).collection(`${book}/months`).get())
  })

  test('writers write and delete months of a moved book; readers cannot', async () => {
    await seed(book, movedPlain)
    const path = `${book}/months/2026-10`
    await assertSucceeds(as(WRITER).doc(path).set(month))
    await assertSucceeds(
      as(OWNER)
        .doc(path)
        .set({ ...month, content: [] }),
    )
    await assertFails(as(READER).doc(path).set(month))
    await assertFails(as(READER).doc(path).delete())
    await assertSucceeds(as(WRITER).doc(path).delete())
  })

  test('a month matches its book: plain month ids, encrypted blobs only', async () => {
    await seed(book, movedPlain)
    await assertFails(as(WRITER).doc(`${book}/months/2026-11`).set(month))
    await assertFails(
      as(WRITER)
        .doc(`${book}/months/2026-13`)
        .set({ ...month, month: '2026-13' }),
    )
    await assertFails(
      as(WRITER)
        .doc(`${book}/months/2026-10`)
        .set({ ...month, extra: true }),
    )
    await assertFails(as(WRITER).doc(`${book}/months/x1`).set(sealedMonth))

    await seed(book, movedEncrypted)
    await assertSucceeds(as(WRITER).doc(`${book}/months/x1`).set(sealedMonth))
    await assertFails(as(WRITER).doc(`${book}/months/2026-10`).set(month))
    await assertFails(
      as(WRITER)
        .doc(`${book}/months/x1`)
        .set({ ...sealedMonth, month: '2026-10' }),
    )
  })

  test('a book never holds its entries itself', async () => {
    await seed(book, movedPlain)
    await assertFails(as(WRITER).doc(book).update({ content: [] }))
    await assertFails(as(OWNER).doc(book).update({ content: [] }))
    await assertFails(as(OWNER).doc(book).set(plainBook))
    await seed(book, { ...plainBook, content: [] })
    await assertFails(as(OWNER).doc(`${book}/months/2026-10`).set(month))
    await assertFails(as(OWNER).doc(book).update({ title: 'Renamed' }))
  })

  test('a new book starts with its months, never with content or unmarked', async () => {
    const created = {
      ...movedPlain,
      permissions: { read: [OWNER], write: [OWNER] },
      invites: undefined,
    }
    delete created.invites
    const database = as(OWNER)
    const batch = database.batch()
    batch.set(database.doc('finances/new'), created)
    batch.set(database.doc('finances/new/months/2026-10'), month)
    await assertSucceeds(batch.commit())
    await assertFails(
      as(OWNER)
        .doc('finances/other')
        .set({ ...created, content: [] }),
    )
    const { entryStore: _entryStore, ...unmarked } = created
    await assertFails(as(OWNER).doc('finances/third').set(unmarked))
  })

  test('encrypting a moved book rewrites its months in the same write', async () => {
    await seed(book, movedPlain)
    await seed(`${book}/months/2026-10`, month)
    const database = as(OWNER)
    const batch = database.batch()
    batch.set(database.doc(book), movedEncrypted)
    batch.delete(database.doc(`${book}/months/2026-10`))
    batch.set(database.doc(`${book}/months/x1`), sealedMonth)
    await assertSucceeds(batch.commit())
    // A plain month can't stay behind in an encrypted book.
    await assertFails(as(OWNER).doc(`${book}/months/2026-10`).set(month))
  })

  test('months of a deleted book are deleted before it, by its writers', async () => {
    await seed(book, movedPlain)
    await seed(`${book}/months/2026-10`, month)
    const database = as(OWNER)
    const batch = database.batch()
    batch.delete(database.doc(`${book}/months/2026-10`))
    batch.delete(database.doc(book))
    await assertSucceeds(batch.commit())
  })
})

describe('health reminder push schedules', () => {
  const log = 'healthLogs/log'
  const path = `${log}/pushSchedule/reminder`
  const people = {
    name: 'Ana',
    owner: OWNER,
    permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
    invites: { read: [STRANGER], write: [] },
    pinnedBy: [],
  }
  const at = new Date(2030, 0, 1, 8)
  const schedule = (overrides = {}) => ({
    kind: 'medicine',
    times: [at, new Date(2030, 0, 1, 20)],
    next: at,
    sealed: { device: 'sealed' },
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    ...overrides,
  })

  test('the people who can edit the log keep them', async () => {
    await seed(log, people)
    await assertSucceeds(as(OWNER).doc(path).set(schedule()))
    await assertSucceeds(
      as(WRITER)
        .doc(path)
        .set(schedule({ kind: 'reminder' })),
    )
    await assertSucceeds(
      as(WRITER)
        .doc(path)
        .set(schedule({ kind: 'reminder', ownerOnly: true })),
    )
    await assertSucceeds(as(WRITER).collection(`${log}/pushSchedule`).get())
    await assertSucceeds(as(OWNER).doc(path).delete())
  })

  test("readers, people invited and strangers can't see or change them", async () => {
    await seed(log, people)
    await seed(path, schedule({ updatedAt: new Date() }))
    for (const uid of [READER, STRANGER, undefined]) {
      await assertFails(as(uid).doc(path).get())
      await assertFails(as(uid).doc(path).set(schedule()))
      await assertFails(as(uid).doc(path).delete())
    }
  })

  test('are refused for a log that is gone', async () => {
    await assertFails(as(OWNER).doc(path).set(schedule()))
  })

  test('keep their shape', async () => {
    await seed(log, people)
    const refused = [
      { kind: 'invitation' },
      { times: [] },
      { times: Array.from({ length: 65 }, () => at) },
      { next: new Date(2030, 0, 2) },
      { sealed: 'sealed' },
      {
        sealed: Object.fromEntries(
          Array.from({ length: 51 }, (_, index) => [`d${index}`, 'x']),
        ),
      },
      { updatedAt: new Date(2020, 0, 1) },
      { medicine: 'Paracetamol' },
      { ownerOnly: 'yes' },
    ]
    for (const overrides of refused)
      await assertFails(as(OWNER).doc(path).set(schedule(overrides)))
  })
})

describe('task due-date push schedules', () => {
  const list = 'tasks/list'
  const path = `${list}/pushSchedule/item`
  const people = {
    title: 'Shopping',
    owner: OWNER,
    permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
    invites: { read: [STRANGER], write: [] },
    pinnedBy: [],
  }
  const at = new Date(2030, 0, 1, 9)
  const schedule = (overrides = {}) => ({
    kind: 'task',
    times: [at],
    next: at,
    sealed: { device: 'sealed' },
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    ...overrides,
  })

  test('the people who can edit the list keep them', async () => {
    await seed(list, people)
    await assertSucceeds(as(OWNER).doc(path).set(schedule()))
    await assertSucceeds(as(WRITER).doc(path).set(schedule()))
    await assertSucceeds(as(WRITER).collection(`${list}/pushSchedule`).get())
    await assertSucceeds(as(OWNER).doc(path).delete())
  })

  test("readers, people invited and strangers can't see or change them", async () => {
    await seed(list, people)
    await seed(path, schedule({ updatedAt: new Date() }))
    for (const uid of [READER, STRANGER, undefined]) {
      await assertFails(as(uid).doc(path).get())
      await assertFails(as(uid).doc(path).set(schedule()))
      await assertFails(as(uid).doc(path).delete())
    }
  })

  test('are refused for a list that is gone', async () => {
    await assertFails(as(OWNER).doc(path).set(schedule()))
  })

  test('keep their shape', async () => {
    await seed(list, people)
    const refused = [
      { kind: 'reminder' },
      { kind: 'medicine' },
      { times: [] },
      { times: Array.from({ length: 65 }, () => at) },
      { next: new Date(2030, 0, 2) },
      { sealed: 'sealed' },
      {
        sealed: Object.fromEntries(
          Array.from({ length: 51 }, (_, index) => [`d${index}`, 'x']),
        ),
      },
      { updatedAt: new Date(2020, 0, 1) },
      { ownerOnly: true },
      { item: 'Pay rent' },
    ]
    for (const overrides of refused)
      await assertFails(as(OWNER).doc(path).set(schedule(overrides)))
  })
})

describe('recurring-entry push schedules', () => {
  const book = 'finances/book'
  const path = `${book}/pushSchedule/rent`
  const people = {
    title: 'Home',
    owner: OWNER,
    permissions: { read: [OWNER, WRITER, READER], write: [OWNER, WRITER] },
    invites: { read: [STRANGER], write: [] },
    pinnedBy: [],
    entryStore: 2,
  }
  const at = new Date(2030, 0, 1, 9)
  const schedule = (overrides = {}) => ({
    kind: 'bill',
    writersOnly: true,
    times: [at],
    next: at,
    sealed: { device: 'sealed' },
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    ...overrides,
  })

  test('the people who can edit the book keep them', async () => {
    await seed(book, people)
    await assertSucceeds(as(OWNER).doc(path).set(schedule()))
    await assertSucceeds(as(WRITER).doc(path).set(schedule()))
    await assertSucceeds(as(WRITER).collection(`${book}/pushSchedule`).get())
    await assertSucceeds(as(OWNER).doc(path).delete())
  })

  test("readers, people invited and strangers can't see or change them", async () => {
    await seed(book, people)
    await seed(path, schedule({ updatedAt: new Date() }))
    for (const uid of [READER, STRANGER, undefined]) {
      await assertFails(as(uid).doc(path).get())
      await assertFails(as(uid).doc(path).set(schedule()))
      await assertFails(as(uid).doc(path).delete())
    }
  })

  test('are refused for a book that is gone', async () => {
    await assertFails(as(OWNER).doc(path).set(schedule()))
  })

  test('keep their shape', async () => {
    await seed(book, people)
    const refused = [
      { kind: 'task' },
      { kind: 'reminder' },
      { writersOnly: false },
      { times: [] },
      { times: Array.from({ length: 65 }, () => at) },
      { next: new Date(2030, 0, 2) },
      { sealed: 'sealed' },
      {
        sealed: Object.fromEntries(
          Array.from({ length: 51 }, (_, index) => [`d${index}`, 'x']),
        ),
      },
      { updatedAt: new Date(2020, 0, 1) },
      { ownerOnly: true },
      { item: 'Rent' },
    ]
    for (const overrides of refused)
      await assertFails(as(OWNER).doc(path).set(schedule(overrides)))
  })
})
