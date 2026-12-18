import { useCallback } from 'react'

import { subscribeToStaffAudit } from '~/apis/firestore/staff'
import { useLiveData } from '~/lib/hooks/use-live-data'
import { TStaffAudit } from '~/lib/types/staff'

const noEntries: TStaffAudit[] = []

// Recent staff actions, for the owner page.
export const useGetStaffAudit = (isEnabled: boolean) => {
  const subscribe = useCallback(
    (
      _uid: string,
      onData: (entries: TStaffAudit[]) => void,
      onError: (error: unknown) => void,
    ) => subscribeToStaffAudit(onData, onError),
    [],
  )
  return useLiveData(subscribe, noEntries, isEnabled)
}
