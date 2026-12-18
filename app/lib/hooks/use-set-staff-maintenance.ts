import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { setStaffMaintenance } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useSetStaffMaintenance = () => {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)

  const mutate = async (request: {
    maintenance: boolean
    message?: string
    until?: string | null
    minAppVersion?: number | null
  }) => {
    setIsPending(true)
    try {
      await setStaffMaintenance(request)
      toast({
        description: t(
          request.maintenance
            ? 'staff.toast.maintenanceOn'
            : 'staff.toast.maintenanceOff',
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
