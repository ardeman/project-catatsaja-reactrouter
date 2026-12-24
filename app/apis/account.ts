import { FirebaseError } from 'firebase/app'
import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'

// As long as the function may take: an account can hold many items.
const TIMEOUT = 540_000

// Deletes the signed-in account and everything in it. It must have signed in
// again within the last minutes (`reauthenticate`).
export const deleteAccount = async () => {
  if (!functions) throw new Error('account/unavailable')
  try {
    await httpsCallable(functions, 'deleteAccount', { timeout: TIMEOUT })()
  } catch (error: unknown) {
    if (error instanceof FirebaseError) {
      if (error.code === 'functions/failed-precondition')
        throw new Error('account/staff', { cause: error })
      if (error.code === 'functions/unauthenticated')
        throw new Error('account/sign-in-again', { cause: error })
    }
    throw error
  }
}
