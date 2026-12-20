import { useCallback, useRef, useState } from 'react'

import { listStaffAccounts } from '~/apis/staff'
import { useToast } from '~/lib/hooks/use-toast'
import {
  TStaffAccount,
  TStaffAccountPageSize,
  TStaffAccountSort,
} from '~/lib/types/staff'
import { getErrorMessage } from '~/lib/utils/firebase-error'

export const useListStaffAccounts = () => {
  const { toast } = useToast()
  const [isPending, setIsPending] = useState(false)
  const [accounts, setAccounts] = useState<TStaffAccount[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const generation = useRef(0)

  const mutate = useCallback(
    async (request: {
      cursor?: string
      seen?: string[]
      sort: TStaffAccountSort
      limit: TStaffAccountPageSize
      search?: string
    }) => {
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
        setAccounts((existing) => {
          if (!request.cursor) return page.accounts
          const seen = new Set(existing.map((account) => account.uid))
          return [
            ...existing,
            ...page.accounts.filter((account) => !seen.has(account.uid)),
          ]
        })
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
