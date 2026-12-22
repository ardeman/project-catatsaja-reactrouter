import { useState } from 'react'

import { resetPasswordWithCode } from '~/apis/firestore/user'
import { toast } from '~/lib/hooks/use-toast'
import { TConfirmPasswordResetRequest } from '~/lib/types/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useConfirmPasswordReset = () => {
  const [isPending, setIsPending] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const mutate = async ({
    oobCode,
    password,
  }: TConfirmPasswordResetRequest) => {
    setIsPending(true)
    try {
      await resetPasswordWithCode(oobCode, password)
      setIsSuccess(true)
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

  return { mutate, isPending, isSuccess }
}
