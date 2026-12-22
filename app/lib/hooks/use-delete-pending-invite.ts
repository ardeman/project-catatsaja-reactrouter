import { deletePendingInvite } from '~/apis/firestore/pending-invite'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

// Cancelling an invite to someone without an account yet.
export const useDeletePendingInvite = () => {
  const mutate = async (id: string) => {
    try {
      await deletePendingInvite(id)
      return true
    } catch (error: unknown) {
      toast({ variant: 'destructive', description: getErrorMessage(error) })
      return false
    }
  }

  return { mutate }
}
