import { useEffect, useState } from 'react'

import { applyEmailActionCode } from '~/apis/firestore/user'
import { TActionCodeResponse } from '~/lib/types/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'

// A code works only once, and React runs effects twice in development: each
// code is applied a single time and every caller shares the outcome.
const applying = new Map<string, Promise<TActionCodeResponse>>()

const applyOnce = (oobCode: string) => {
  const pending = applying.get(oobCode) ?? applyEmailActionCode(oobCode)
  applying.set(oobCode, pending)
  return pending
}

// Verifies, changes or restores the account's email as soon as the link
// opens, like Firebase's own page did.
export const useApplyActionCode = (oobCode: string) => {
  const [data, setData] = useState<TActionCodeResponse>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    let isCancelled = false
    const apply = async () => {
      try {
        const info = await applyOnce(oobCode)
        if (!isCancelled) setData(info)
      } catch (error_: unknown) {
        if (!isCancelled) setError(getErrorMessage(error_))
      }
    }
    void apply()
    return () => {
      isCancelled = true
    }
  }, [oobCode])

  return { data, error, isLoading: !data && !error }
}
