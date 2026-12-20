import { useMemo } from 'react'

import { dueRecurring } from '~/lib/utils/recurring'

import { useClock } from './use-clock'
import { useGetFinances } from './use-get-finances'
import { useUserData } from './use-get-user'

// Recurring entries due now, in the books the person can edit: shown on
// the Finances menu and in the notifications.
export const useGetDueBills = () => {
  const { data: finances } = useGetFinances()
  const { data: userData } = useUserData()
  const uid = userData?.uid
  const { today } = useClock()

  return useMemo(() => {
    const due = (finances ?? [])
      .filter(
        (finance) =>
          finance.owner === uid ||
          !!(uid && finance.permissions?.write.includes(uid)),
      )
      .map((finance) => ({
        id: finance.id,
        title: finance.title,
        items: dueRecurring(finance.recurring, today),
      }))
      .filter((finance) => finance.items.length > 0)
    const count = due.reduce((sum, finance) => sum + finance.items.length, 0)
    return { count, finances: due }
  }, [finances, uid, today])
}
