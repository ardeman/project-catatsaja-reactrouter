import { useSyncExternalStore } from 'react'

import {
  readHideAmounts,
  subscribeHideAmounts,
  writeHideAmounts,
} from '~/lib/utils/hide-amounts'

// Whether this browser hides money amounts, and a setter that updates every
// amount on screen.
export const useHideAmounts = () => {
  const hidden = useSyncExternalStore(
    subscribeHideAmounts,
    readHideAmounts,
    () => false,
  )
  return [hidden, writeHideAmounts] as const
}
