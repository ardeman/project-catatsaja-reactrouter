import { useState } from 'react'

import { lookupStaffAccount } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffLookup } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useLookupStaffAccount = () => {
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)
  const [data, setData] = useState<TStaffLookup>()

  const mutate = async (email: string) => {
    setIsPending(true)
    try {
      const result = await lookupStaffAccount(email)
      setData(result)
      return result
    } catch (error) {
      setData(undefined)
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  return { data, setData, mutate, isPending }
}
