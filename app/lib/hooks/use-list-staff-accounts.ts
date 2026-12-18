import { useCallback, useState } from 'react'

import { listStaffAccounts } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffAccount } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useListStaffAccounts = () => {
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)
  const [accounts, setAccounts] = useState<TStaffAccount[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  const mutate = useCallback(
    async (cursor?: string) => {
      setIsPending(true)
      try {
        const page = await listStaffAccounts(cursor)
        setAccounts((current) =>
          cursor ? [...current, ...page.accounts] : page.accounts,
        )
        setNextCursor(page.nextCursor)
        setLoaded(true)
      } catch (error) {
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      } finally {
        setIsPending(false)
      }
    },
    [toast],
  )

  return { accounts, nextCursor, loaded, mutate, isPending }
}
