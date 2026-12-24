import { useState } from 'react'

import { deleteAccount } from '~/apis/account'
import { hasPasswordSignIn, reauthenticate } from '~/apis/firestore/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'
import { leaveDevice } from '~/lib/utils/leave-device'

// Deleting the account for good. It needs the account's sign-in again: the
// password, typed with the confirmation, or Google's popup, which
// `signInAgain` opens first. Errors come back as a message for the dialog.
export const useDeleteAccount = () => {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string>()
  const [hasSignedInAgain, setHasSignedInAgain] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setIsPending(true)
    setError(undefined)
    try {
      await action()
    } catch (error_: unknown) {
      setError(getErrorMessage(error_))
    } finally {
      setIsPending(false)
    }
  }

  return {
    isPending,
    error,
    needsPassword: hasPasswordSignIn(),
    hasSignedInAgain,
    clearError: () => {
      setError(undefined)
      setHasSignedInAgain(false)
    },
    signInAgain: () =>
      run(async () => {
        await reauthenticate()
        setHasSignedInAgain(true)
      }),
    mutate: (password: string) =>
      run(async () => {
        if (hasPasswordSignIn()) await reauthenticate(password)
        await deleteAccount()
        try {
          await leaveDevice('/')
        } catch {
          // The account is gone: whatever is left here, start again.
          location.assign('/')
        }
      }),
  }
}
