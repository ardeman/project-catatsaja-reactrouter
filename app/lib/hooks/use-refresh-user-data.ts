import { useEffect } from 'react'
import { useRevalidator } from 'react-router'

import { refreshUserData } from '~/apis/firestore/user'

// Once the app shows a profile kept in this browser, checks the server's
// copy and loads the profile again when it changed (e.g. settings saved on
// another device). Also retries when the tab returns if the first check failed
// (e.g. after a tab discard while Auth/App Check was still restoring).
export const useRefreshUserData = () => {
  const { revalidate } = useRevalidator()

  useEffect(() => {
    let isCurrent = true
    let shouldRetry = false
    const check = () => {
      shouldRetry = false
      void refreshUserData()
        .then((changed) => {
          if (!isCurrent) return
          if (changed) void revalidate()
        })
        .catch(() => {
          if (isCurrent) shouldRetry = true
        })
    }
    const retryIfNeeded = () => {
      if (!shouldRetry || document.visibilityState !== 'visible') return
      check()
    }
    check()
    document.addEventListener('visibilitychange', retryIfNeeded)
    addEventListener('online', retryIfNeeded)
    return () => {
      isCurrent = false
      document.removeEventListener('visibilitychange', retryIfNeeded)
      removeEventListener('online', retryIfNeeded)
    }
  }, [revalidate])
}
