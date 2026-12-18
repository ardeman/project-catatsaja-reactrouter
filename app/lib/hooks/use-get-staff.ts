import { useCallback } from 'react'

import { subscribeToStaff } from '~/apis/firestore/staff'
import { useLiveData } from '~/lib/hooks/use-live-data'
import { TStaffResponse } from '~/lib/types/staff'

// Whether the signed-in person is site staff, and which role they have.
export const useGetStaff = () => {
  const subscribe = useCallback(
    (
      uid: string,
      onData: (staff: TStaffResponse | undefined) => void,
      onError: (error: unknown) => void,
    ) => subscribeToStaff(uid, onData, onError),
    [],
  )
  return useLiveData(subscribe)
}
