import { useCallback } from 'react'

import { subscribeToStaffMembers } from '~/apis/firestore/staff'
import { useLiveData } from '~/lib/hooks/use-live-data'
import { TStaffResponse } from '~/lib/types/staff'

const noMembers: TStaffResponse[] = []

// Staff named by the owner. Empty for anyone else: the rules refuse the list.
export const useGetStaffMembers = (isEnabled: boolean) => {
  const subscribe = useCallback(
    (
      _uid: string,
      onData: (members: TStaffResponse[]) => void,
      onError: (error: unknown) => void,
    ) => subscribeToStaffMembers(onData, onError),
    [],
  )
  return useLiveData(subscribe, noMembers, isEnabled)
}
