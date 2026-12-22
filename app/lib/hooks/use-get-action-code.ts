import { useEffect, useState } from 'react'

import { checkActionCode } from '~/apis/firestore/user'
import { TActionCodeResponse } from '~/lib/types/user'
import { getErrorMessage } from '~/lib/utils/firebase-error'

// Whether a reset password link can still be used, and for which account.
export const useGetActionCode = (oobCode: string) => {
  const [data, setData] = useState<TActionCodeResponse>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    let isCancelled = false
    const check = async () => {
      try {
        const info = await checkActionCode(oobCode)
        if (!isCancelled) setData(info)
      } catch (error_: unknown) {
        if (!isCancelled) setError(getErrorMessage(error_))
      }
    }
    void check()
    return () => {
      isCancelled = true
    }
  }, [oobCode])

  return { data, error, isLoading: !data && !error }
}
