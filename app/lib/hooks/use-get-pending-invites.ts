import { subscribeToPendingInvites } from '~/apis/firestore/pending-invite'
import { TPendingInviteResponse } from '~/lib/types/pending-invite'

import { useLiveData } from './use-live-data'

const EMPTY: TPendingInviteResponse[] = []

// The person's invites to people without an account yet, of every item, live.
export const useGetPendingInvites = () =>
  useLiveData(subscribeToPendingInvites, EMPTY)
