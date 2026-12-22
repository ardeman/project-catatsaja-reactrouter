import { FirebaseError } from 'firebase/app'
import {
  applyActionCode,
  checkActionCode as checkActionCodeAuth,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updatePassword as updatePasswordAuth,
  updateProfile as updateProfileAuth,
  type User,
} from 'firebase/auth'
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  setDoc,
  updateDoc,
} from 'firebase/firestore'

import { auth } from '~/lib/configs/firebase'
import { firestore } from '~/lib/configs/firestore'
import { TDateFormat, TWeekStart } from '~/lib/types/date'
import {
  TCurrencyFormatRequest,
  TUpdateAppearanceRequest,
  TUpdateHealthSettingsRequest,
  TUpdateNavigationRequest,
  TUpdateProfileRequest,
} from '~/lib/types/settings'
import {
  TActionCodeResponse,
  TSignInRequest,
  TSignUpRequest,
  TUserResponse,
} from '~/lib/types/user'
import { forgetReferralCode, savedReferralCode } from '~/lib/utils/referral'
import { waitForAuth } from '~/lib/utils/wait-for-auth'

// Function to fetch user data from Firestore
// Creates the profile document when it is missing, e.g. when sign-up stopped
// halfway. Without it the account cannot be found for sharing or create
// anything (the rules require it).
const ensureUserProfile = async (user: User) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  const reference = doc(firestore, 'users', user.uid)
  const snap = await getDoc(reference)
  if (snap.exists()) return snap
  const inviteCode = savedReferralCode()
  await setDoc(reference, {
    displayName: user.displayName || user.email?.split('@', 1)[0] || '',
    email: user.email,
    photoURL: user.photoURL || '',
    createdAt: new Date(),
    ...(inviteCode && { inviteCode }),
  })
  if (inviteCode) forgetReferralCode()
  return await getDoc(reference)
}

// Keeps `userLookup/{email}` pointing at this account, so others can find it
// to share with: created for accounts made before it existed, and moved when
// the email changes. Usually nothing to write. A failure only means not being
// findable for now, so it never blocks loading the app.
const syncEmailLookup = async (user: User, lookupEmail?: string) => {
  if (!firestore) return
  const email = user.email?.toLowerCase()
  if (!email || email === lookupEmail) return
  if (lookupEmail) {
    try {
      await deleteDoc(doc(firestore, 'userLookup', lookupEmail))
    } catch {
      // Already gone, or filed by an older version: the new entry still
      // takes over below.
    }
  }
  try {
    await setDoc(doc(firestore, 'userLookup', email), { uid: user.uid })
    await updateDoc(doc(firestore, 'users', user.uid), { lookupEmail: email })
  } catch {
    // Tried again on the next load.
  }
}

// The profile as last loaded, to tell whether the server's copy differs.
const loaded: { profile?: string } = {}

// The app waits for the profile before it shows anything, so a copy this
// browser kept is used when there is one: the server's copy is then checked
// in the background (`refreshUserData`). Only a copy with encryption keys is
// trusted: one without could be from before keys were made on another
// device, and setting up again would replace them.
const readCachedProfile = async (uid: string) => {
  if (!firestore) return
  try {
    const snap = await getDocFromCache(doc(firestore, 'users', uid))
    if (snap.exists() && snap.data().publicKey) return snap
  } catch {
    // Not kept in this browser.
  }
}

export const fetchUserData = async () => {
  if (!auth) {
    throw new Error('Firebase Auth is not initialized.')
  }
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  const user = auth.currentUser ?? (await waitForAuth())
  if (!user) {
    throw new Error('No authenticated user found.')
  }

  const cached = await readCachedProfile(user.uid)
  const snap = cached ?? (await ensureUserProfile(user))
  const data = snap.data()
  const lookup = syncEmailLookup(user, data?.lookupEmail as string | undefined)
  if (!cached) await lookup
  loaded.profile = cached ? JSON.stringify(data) : undefined
  return {
    ...data,
    uid: snap.id,
  } as TUserResponse
}

// Pulls the server's profile into this browser's copy, so a trial the
// server just wrote is what the next load reads.
export const readUserProfileFromServer = async () => {
  const uid = auth?.currentUser?.uid
  if (!firestore || !uid) return
  await getDocFromServer(doc(firestore, 'users', uid))
}

export const finishLookOnboarding = async () => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  await updateDoc(doc(firestore, 'users', auth.currentUser.uid), {
    lookOnboardingDone: true,
    updatedAt: new Date(),
  })
}

// After the profile came from this browser's copy: fetches the server's,
// which also updates that copy. True when it differs, so the app loads it
// again.
export const refreshUserData = async () => {
  const uid = auth?.currentUser?.uid
  const profile = loaded.profile
  loaded.profile = undefined
  if (!firestore || !uid || profile === undefined) return false
  try {
    const snap = await getDocFromServer(doc(firestore, 'users', uid))
    return JSON.stringify(snap.data()) !== profile
  } catch {
    // Offline: the kept copy stands.
    return false
  }
}

// Finding someone by email goes through `userLookup/{email}`, which only
// holds their id and can only be read one entry at a time: profiles can't
// be listed, so nobody can download everyone's email and name.
export const fetchUsersByEmail = async (email: string) => {
  if (!auth) {
    throw new Error('Firebase Auth is not initialized.')
  }
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  const normalized = email.trim().toLowerCase()
  if (!normalized || normalized === auth.currentUser?.email?.toLowerCase())
    return []
  const lookup = await getDoc(doc(firestore, 'userLookup', normalized))
  const uid = lookup.data()?.uid as string | undefined
  if (!uid) return []
  const profile = await getDoc(doc(firestore, 'users', uid))
  return profile.exists()
    ? [{ ...profile.data(), uid: profile.id } as TUserResponse]
    : []
}

// Profiles of the given users, read one by one (profiles can't be listed).
export const fetchUsersByIds = async (uids: string[]) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  const database = firestore
  const snaps = await Promise.all(
    uids.map((uid) => getDoc(doc(database, 'users', uid))),
  )
  return snaps
    .filter((snap) => snap.exists())
    .map((snap) => ({ ...snap.data(), uid: snap.id }) as TUserResponse)
}

export const updateProfile = async (userData: TUpdateProfileRequest) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth?.currentUser.uid)
  return await updateDoc(reference, {
    ...userData,
    updatedAt: new Date(),
  })
}

export const updateAppearance = async (data: TUpdateAppearanceRequest) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    ...data,
    updatedAt: new Date(),
  })
}

export const updateNavigation = async (data: TUpdateNavigationRequest) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    ...data,
    updatedAt: new Date(),
  })
}

export const updateHealthSettings = async (
  data: TUpdateHealthSettingsRequest,
) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    ...data,
    updatedAt: new Date(),
  })
}

export const updateCurrencyFormat = async (data: TCurrencyFormatRequest) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    currencyFormat: data,
    updatedAt: new Date(),
  })
}

export const updateDateFormat = async (data: {
  dateFormat?: TDateFormat
  weekStartsOn?: TWeekStart
}) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    ...data,
    updatedAt: new Date(),
  })
}

export const login = async (userData: TSignInRequest) => {
  const { email, password } = userData
  if (!auth || !firestore) {
    throw new Error('Firebase is not initialized.')
  }

  // Sign in with email and password
  const result = await signInWithEmailAndPassword(auth, email, password)
  const user = result.user
  if (!user) return

  const snap = await ensureUserProfile(user)
  const profile = snap.data()

  // Update the email in Firestore if it's different
  if (profile && user.email && profile.email !== user.email) {
    return await updateDoc(snap.ref, {
      email,
      updatedAt: new Date(),
    })
  }
}

export const loginWithGoogle = async () => {
  if (!auth || !firestore) {
    throw new Error('Firebase is not initialized.')
  }
  const provider = new GoogleAuthProvider()

  // Sign in with Google
  const result = await signInWithPopup(auth, provider)
  const user = result.user

  if (!user) return

  await ensureUserProfile(user)
  // A new account starts with end-to-end encryption (set up right after).
  if (getAdditionalUserInfo(result)?.isNewUser)
    await updateDoc(doc(firestore, 'users', user.uid), {
      encryptionRequired: true,
    })
}

// Whether the account signs in with a password (otherwise only Google).
export const hasPasswordSignIn = () =>
  !!auth?.currentUser?.providerData.some(
    (provider) => provider.providerId === 'password',
  )

// Signing in again before a change that someone holding an unlocked device
// shouldn't make alone: with the account password, or Google's popup for an
// account without one.
export const reauthenticate = async (password?: string) => {
  const user = auth?.currentUser
  if (!user) throw new Error('No user is currently signed in.')
  await (password === undefined
    ? reauthenticateWithPopup(user, new GoogleAuthProvider())
    : reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email ?? '', password),
      ))
}

// A new sign-in password, after checking the current one so someone holding
// an unlocked device can't change it. The encryption passphrase is separate
// and stays as it is.
export const changePassword = async (
  currentPassword: string,
  newPassword: string,
) => {
  const user = auth?.currentUser
  if (!user) throw new Error('No user is currently signed in.')
  try {
    await reauthenticate(currentPassword)
  } catch (error: unknown) {
    if (
      error instanceof FirebaseError &&
      [
        'auth/invalid-credential',
        'auth/wrong-password',
        'auth/invalid-login-credentials',
      ].includes(error.code)
    ) {
      throw new Error('password/wrong-current', { cause: error })
    }
    throw error
  }
  await updatePasswordAuth(user, newPassword)
}

// The links in account emails (reset password, verify or change the email)
// open `/auth/action` with a one-time code.
export const checkActionCode = async (
  oobCode: string,
): Promise<TActionCodeResponse> => {
  if (!auth) throw new Error('Firebase Auth is not initialized.')
  const { data } = await checkActionCodeAuth(auth, oobCode)
  return {
    email: data.email ?? '',
    previousEmail: data.previousEmail ?? undefined,
  }
}

export const resetPasswordWithCode = async (
  oobCode: string,
  newPassword: string,
) => {
  if (!auth) throw new Error('Firebase Auth is not initialized.')
  await confirmPasswordReset(auth, oobCode, newPassword)
}

// Uses the code once: a second try fails as an invalid code.
export const applyEmailActionCode = async (oobCode: string) => {
  if (!auth) throw new Error('Firebase Auth is not initialized.')
  const info = await checkActionCode(oobCode)
  await applyActionCode(auth, oobCode)
  try {
    // A signed-in tab sees the verified or changed email at once.
    await auth.currentUser?.reload()
  } catch {
    // The email change ended this session: Auth signs it out.
  }
  return info
}

export const register = async (userData: TSignUpRequest) => {
  const { email, password, displayName, language, theme, size } = userData
  if (!auth || !firestore) {
    throw new Error('Firebase is not initialized.')
  }
  // Create the user with Firebase Auth
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password,
  )
  const user = userCredential.user

  if (user) {
    // Update the user's profile with the display name
    await updateProfileAuth(user, {
      displayName,
    })

    // Store user data in Firestore first: the account is unusable without it
    const inviteCode = savedReferralCode()
    await setDoc(doc(firestore, 'users', user.uid), {
      displayName,
      email,
      language,
      theme,
      size,
      // New accounts start with end-to-end encryption (set up right after).
      encryptionRequired: true,
      createdAt: new Date(),
      ...(inviteCode && { inviteCode }),
    })
    if (inviteCode) forgetReferralCode()

    // A failed verification email must not fail the sign-up; it can be sent
    // again from the account settings.
    try {
      await sendEmailVerification(user)
    } catch {
      // ignored on purpose
    }
  } else {
    throw new Error('No user is currently signed in.')
  }
}

// Agreeing to AI features sending what they work on to Google: saved on the
// profile, so the notice isn't shown again on any device.
export const updateAiConsent = async (hasConsented: boolean) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    aiConsent: hasConsented,
    updatedAt: new Date(),
  })
}

// The newest release the person has seen: saved on the profile, so "What's
// new" leaves the notifications on every device.
export const updateSeenRelease = async (date: string) => {
  if (!firestore) {
    throw new Error('Firebase Firestore is not initialized.')
  }
  if (!auth?.currentUser) {
    throw new Error('No user is currently signed in.')
  }
  const reference = doc(firestore, 'users', auth.currentUser.uid)
  return await updateDoc(reference, {
    seenRelease: date,
    updatedAt: new Date(),
  })
}
