import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { setStaffAdmin } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useSetStaffAdmin = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)

  const mutate = async (email: string, isAdmin: boolean) => {
    setIsPending(true)
    try {
      await setStaffAdmin(email, isAdmin)
      toast({
        description: t(
          isAdmin ? 'staff.toast.adminAdded' : 'staff.toast.adminRemoved',
        ),
      })
      return true
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
