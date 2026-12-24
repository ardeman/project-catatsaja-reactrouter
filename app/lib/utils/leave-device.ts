import { signOut } from 'firebase/auth'

import { clearOfflineData } from '~/apis/firestore/cache'
import { deletePushToken } from '~/apis/firestore/push-token'
import { readSavedPushToken, unsubscribeFromPush } from '~/apis/push'
import { auth } from '~/lib/configs/firebase'
import { rememberSignedIn } from '~/lib/constants/navigation'
import { clearAllDrafts } from '~/lib/utils/drafts'
import { endSession } from '~/lib/utils/encryption-session'
import { forgetLook } from '~/lib/utils/look'
import { forgetDeviceKey } from '~/lib/utils/push-device'
import { startSigningOut, stopSigningOut } from '~/lib/utils/signing-out'

// How long signing out waits for this device's push token to be removed.
const PUSH_TOKEN_WAIT = 3000

const stopPush = async () => {
  try {
    await forgetDeviceKey()
  } catch {
    // No IndexedDB: there was no key either.
  }
  const token = readSavedPushToken()
  if (!token) return
  await Promise.race([
    (async () => {
      try {
        await deletePushToken(token)
      } catch {
        // Not removed: the server drops it once it stops working.
      }
    })(),
    new Promise((resolve) => setTimeout(resolve, PUSH_TOKEN_WAIT)),
  ])
  await unsubscribeFromPush()
}

// Signs out and removes everything of the person's from this browser, then
// starts the page again at `path`: the Firestore connection is closed.
export const leaveDevice = async (path: string) => {
  if (!auth) {
    throw new Error('Firebase Auth is not initialized.')
  }
  try {
    // This device stops getting the person's notifications: whoever
    // signs in next must turn them on for themselves.
    await stopPush()
    // Forget the unlocked encryption key on this device too, and this
    // device's copies of the person's items and unsaved drafts.
    await endSession()
    startSigningOut()
    await clearOfflineData()
    await signOut(auth)
    clearAllDrafts()
    rememberSignedIn(false)
    forgetLook()
    location.assign(path)
  } catch (error: unknown) {
    stopSigningOut()
    throw error
  }
}
