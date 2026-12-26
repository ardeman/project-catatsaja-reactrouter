import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { refundStaffPlus, revokeStaffPlus, setStaffPlus } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffAccount } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useSetStaffPlus = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)

  const grant = async (request: {
    uid: string
    months?: 1 | 3 | 12
    endsAt?: string
  }) => {
    setIsPending(true)
    try {
      const { account } = await setStaffPlus(request)
      toast({ description: t('staff.toast.plusGranted') })
      return account
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  const revoke = async (uid: string): Promise<TStaffAccount | undefined> => {
    setIsPending(true)
    try {
      const { account } = await revokeStaffPlus(uid)
      toast({ description: t('staff.toast.plusRevoked') })
      return account
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  const refund = async (request: { uid: string; orderId: string }) => {
    setIsPending(true)
    try {
      const result = await refundStaffPlus(request)
      toast({ description: t('staff.toast.plusRefunded') })
      return result
    } catch (error) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  return { grant, revoke, refund, isPending }
}
