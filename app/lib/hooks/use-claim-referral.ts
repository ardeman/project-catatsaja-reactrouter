import { useEffect } from 'react'

import { claimReferral } from '~/apis/referral'
import { auth } from '~/lib/configs/firebase'
import { useAuthUser } from '~/lib/hooks/use-auth-user'

// After the email is verified, settle the invite: both people get their
// Plus days. A failure waits for the next visit.
export const useClaimReferral = () => {
  const { data: user } = useAuthUser()

  useEffect(() => {
    if (!user) return
    let isCancelled = false
    const settle = async () => {
      try {
        await auth?.currentUser?.reload()
        if (isCancelled || !auth?.currentUser?.emailVerified) return
        await claimReferral()
      } catch {
        // Functions not deployed yet, or offline: try again next time.
      }
    }
    void settle()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void settle()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      isCancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])
}
