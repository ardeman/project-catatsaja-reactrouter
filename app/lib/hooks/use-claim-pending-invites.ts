import { useEffect } from 'react'

import { claimPendingInvites } from '~/apis/firestore/pending-invite'
import { auth } from '~/lib/configs/firebase'
import { useAuthUser } from '~/lib/hooks/use-auth-user'

// Once the email is verified, invites sent to it before the account existed
// get the person's id, for the inviter's app to send. A failure waits for
// the next visit.
export const useClaimPendingInvites = () => {
  const { data: user } = useAuthUser()

  useEffect(() => {
    if (!user) return
    let isCancelled = false
    const claim = async () => {
      try {
        const current = auth?.currentUser
        if (!current) return
        await current.reload()
        if (isCancelled || !current.emailVerified) return
        // Verified since the token was issued: the rules read the token.
        const token = await current.getIdTokenResult()
        if (!token.claims.email_verified) await current.getIdToken(true)
        await claimPendingInvites()
      } catch {
        // Offline: try again next time.
      }
    }
    void claim()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void claim()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      isCancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])
}
