import { useState } from 'react'

import { getErrorMessage } from '~/lib/utils/firebase-error'
import { leaveDevice } from '~/lib/utils/leave-device'

import { toast } from './use-toast'

export const useLogout = () => {
  const [isPending, setIsPending] = useState(false)
  const [isError, setIsError] = useState(false)

  const mutate = async () => {
    setIsPending(true)
    setIsError(false)
    try {
      await leaveDevice('/auth/sign-in')
    } catch (error: unknown) {
      setIsError(true)
      const message = getErrorMessage(error)
      toast({
        variant: 'destructive',
        description: message,
      })
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending, isError }
}
