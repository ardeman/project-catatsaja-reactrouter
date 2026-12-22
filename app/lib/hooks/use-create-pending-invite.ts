import { useState } from 'react'

import { createPendingInvite } from '~/apis/firestore/pending-invite'
import { TCreatePendingInviteRequest } from '~/lib/types/pending-invite'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

// Inviting by email someone who has no account yet.
export const useCreatePendingInvite = () => {
  const [isPending, setIsPending] = useState(false)

  const mutate = async (request: TCreatePendingInviteRequest) => {
    setIsPending(true)
    try {
      await createPendingInvite(request)
      return true
    } catch (error: unknown) {
      toast({ variant: 'destructive', description: getErrorMessage(error) })
      return false
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
