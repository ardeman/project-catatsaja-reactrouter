import { useEffect, useState } from 'react'

import { getStaffOverview } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffOverview } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useGetStaffOverview = (isEnabled: boolean) => {
  const { toast } = useToast()
  const [data, setData] = useState<TStaffOverview>()
  const [isLoading, setIsLoading] = useState(isEnabled)

  useEffect(() => {
    if (!isEnabled) return
    let isCurrent = true
    void getStaffOverview()
      .then((overview) => {
        if (isCurrent) setData(overview)
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [isEnabled, toast])

  return { data, isLoading }
}
