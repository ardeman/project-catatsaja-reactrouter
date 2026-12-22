import { useEffect, useRef, useState } from 'react'

import { sendClaimedInvite } from '~/apis/firestore/pending-invite'
import { useEncryptionSession } from '~/lib/hooks/use-encryption-session'
import { useGetPendingInvites } from '~/lib/hooks/use-get-pending-invites'

// Someone invited by email has signed up: their invitation goes out from
// this app, as if shared from the dialog. Tried again when the list
// changes, the device is unlocked or the app is opened again (they may
// have turned encryption on meanwhile); what can't go yet stays pending.
export const useSendClaimedInvites = () => {
  const { data: invites } = useGetPendingInvites()
  const { status } = useEncryptionSession()
  const sending = useRef(new Set<string>())
  const [visits, setVisits] = useState(0)

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible')
        setVisits((count) => count + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    const claimed = (invites ?? []).filter(
      (invite) => invite.uid && !sending.current.has(invite.id),
    )
    if (claimed.length === 0) return
    for (const invite of claimed) sending.current.add(invite.id)
    void (async () => {
      for (const invite of claimed) {
        try {
          await sendClaimedInvite(invite)
        } catch {
          // Offline, or the item changed meanwhile: tried again later.
        } finally {
          sending.current.delete(invite.id)
        }
      }
    })()
  }, [invites, status, visits])
}
