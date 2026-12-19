import { useState } from 'react'
import { useRevalidator } from 'react-router'

import { finishLookOnboarding } from '~/apis/firestore/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useFinishLookOnboarding = () => {
  const { revalidate } = useRevalidator()
  const [isPending, setIsPending] = useState(false)

  const finish = async () => {
    setIsPending(true)
    try {
      await finishLookOnboarding()
      await revalidate()
      return true
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
      return false
    } finally {
      setIsPending(false)
    }
  }

  return Object.assign(finish, { isPending })
}
