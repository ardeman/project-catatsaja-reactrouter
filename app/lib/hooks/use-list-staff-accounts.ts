import { useCallback, useRef, useState } from 'react'

import { listStaffAccounts } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import { TStaffAccount, TStaffAccountSort } from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useListStaffAccounts = () => {
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)
  const [accounts, setAccounts] = useState<TStaffAccount[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const generation = useRef(0)

  const mutate = useCallback(
    async (request: { cursor?: string; sort: TStaffAccountSort }) => {
      const current = ++generation.current
      if (!request.cursor) {
        setAccounts([])
        setNextCursor(null)
        setLoaded(false)
      }
      setIsPending(true)
      try {
        const page = await listStaffAccounts(request)
        if (current !== generation.current) return
        setAccounts((existing) =>
          request.cursor ? [...existing, ...page.accounts] : page.accounts,
        )
        setNextCursor(page.nextCursor)
        setLoaded(true)
      } catch (error) {
        if (current !== generation.current) return
        toast({
          variant: 'destructive',
          description: getErrorMessage(error),
        })
      } finally {
        if (current === generation.current) setIsPending(false)
      }
    },
    [toast],
  )

  return { accounts, nextCursor, loaded, mutate, isPending }
}
