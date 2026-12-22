import { updatePendingInvite } from '~/apis/firestore/pending-invite'
import { TUpdatePendingInviteRequest } from '~/lib/types/pending-invite'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

// The access offered to someone invited by email.
export const useUpdatePendingInvite = () => {
  const mutate = async (request: TUpdatePendingInviteRequest) => {
    try {
      await updatePendingInvite(request)
    } catch (error: unknown) {
      toast({ variant: 'destructive', description: getErrorMessage(error) })
    }
  }

  return { mutate }
}
