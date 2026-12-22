import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'

import { auth } from '~/lib/configs/firebase'
import { firestore } from '~/lib/configs/firestore'
import { TLiveSubscription } from '~/lib/types/common'
import {
  TCreatePendingInviteRequest,
  TPendingInviteResponse,
  TUpdatePendingInviteRequest,
} from '~/lib/types/pending-invite'

import {
  InviteRefused,
  readOwnShared,
  RecipientWithoutEncryption,
  setSharedPermission,
} from './shared-document'

// People invited by email before they have an account
// (`pendingInvites`, see firestore.rules). One per item and address.

const requireUser = () => {
  if (!firestore) throw new Error('Firebase Firestore is not initialized.')
  const user = auth?.currentUser
  if (!user) throw new Error('No user is currently signed in.')
  return { database: firestore, user }
}

const idOf = ({
  collection: name,
  item,
  email,
}: Pick<TPendingInviteResponse, 'collection' | 'item' | 'email'>) =>
  `${name}_${item}_${email}`

export const createPendingInvite = async (
  request: TCreatePendingInviteRequest,
) => {
  const { database, user } = requireUser()
  const email = request.email.trim().toLowerCase()
  return setDoc(doc(database, 'pendingInvites', idOf({ ...request, email })), {
    owner: user.uid,
    email,
    collection: request.collection,
    item: request.item,
    permission: request.permission,
    lang: request.lang,
    createdAt: serverTimestamp(),
  })
}

export const updatePendingInvite = async ({
  id,
  permission,
}: TUpdatePendingInviteRequest) => {
  const { database } = requireUser()
  return updateDoc(doc(database, 'pendingInvites', id), { permission })
}

export const deletePendingInvite = async (id: string) => {
  const { database } = requireUser()
  return deleteDoc(doc(database, 'pendingInvites', id))
}

// The person's own pending invites, of every item, live.
export const subscribeToPendingInvites: TLiveSubscription<
  TPendingInviteResponse[]
> = (uid, onData, onError) => {
  const { database } = requireUser()
  return onSnapshot(
    query(collection(database, 'pendingInvites'), where('owner', '==', uid)),
    (snap) =>
      onData(
        snap.docs.map(
          (document) =>
            ({ ...document.data(), id: document.id }) as TPendingInviteResponse,
        ),
      ),
    onError,
  )
}

// Signed in with an address someone invited (verified: the rules check it),
// the person puts their id on those invites for the owner's app to send.
export const claimPendingInvites = async () => {
  const { database, user } = requireUser()
  const email = user.email?.toLowerCase()
  if (!email || !user.emailVerified) return
  const snap = await getDocs(
    query(collection(database, 'pendingInvites'), where('email', '==', email)),
  )
  await Promise.all(
    snap.docs
      .filter(
        (document) =>
          !document.data().uid && document.data().owner !== user.uid,
      )
      .map((document) => updateDoc(document.ref, { uid: user.uid })),
  )
}

// A claimed invite, sent as a regular invitation from the owner's app (so
// an encrypted item's key is sealed for them, and someone who blocked the
// owner is refused), then removed. Left for later while this device is
// locked, or while an encrypted item waits for them to turn encryption on
// ('needsPlain': the share dialog offers to share it without encryption).
export const sendClaimedInvite = async (
  invite: TPendingInviteResponse,
  options: { allowPlain?: boolean } = {},
) => {
  const uid = invite.uid
  if (!uid) return 'waiting' as const
  const item = await readOwnShared(invite.collection, invite.item)
  if (item === 'locked') return 'locked' as const
  const isIn =
    item !== 'gone' &&
    [...(item.permissions?.read ?? []), ...(item.invites?.read ?? [])].includes(
      uid,
    )
  if (item !== 'gone' && !isIn)
    try {
      await setSharedPermission(
        invite.collection,
        item,
        uid,
        invite.permission,
        options,
      )
    } catch (error: unknown) {
      if (error instanceof RecipientWithoutEncryption)
        return 'needsPlain' as const
      if (!(error instanceof InviteRefused)) throw error
    }
  await deletePendingInvite(invite.id)
  return 'sent' as const
}
