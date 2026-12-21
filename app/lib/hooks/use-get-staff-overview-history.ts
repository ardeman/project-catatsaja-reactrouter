import { useEffect, useState } from 'react'

import { getStaffOverviewHistory } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffOverviewHistory } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useGetStaffOverviewHistory = (isEnabled: boolean) => {
  const { toast } = useToast()
  const [data, setData] = useState<TStaffOverviewHistory>()
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    if (!isEnabled || data || hasFailed) return
    let isCurrent = true
    void getStaffOverviewHistory()
      .then((history) => {
        if (isCurrent) setData(history)
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        setHasFailed(true)
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      })
    return () => {
      isCurrent = false
    }
  }, [isEnabled, data, hasFailed, toast])

  return { data, isLoading: isEnabled && !data && !hasFailed }
}
