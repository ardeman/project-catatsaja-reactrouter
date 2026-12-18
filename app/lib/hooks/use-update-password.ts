import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRevalidator } from 'react-router'

import { changePassword } from '~/apis/firestore/user'
import { toast } from '~/lib/hooks/use-toast'
import { TChangePasswordRequest } from '~/lib/types/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useUpdatePassword = () => {
  const { revalidate } = useRevalidator()
  const { t } = useTranslation()
  const [isPending, setIsPending] = useState(false)

  const mutate = async (data: TChangePasswordRequest) => {
    setIsPending(true)
    try {
      await changePassword(data.currentPassword, data.password)
      toast({
        description: t('auth.toast.changePassword'),
      })
      revalidate()
      return true
    } catch (error: unknown) {
      const message = getErrorMessage(error)
      toast({
        variant: 'destructive',
        description: message,
      })
      return false
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
