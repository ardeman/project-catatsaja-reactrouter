import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'
import { TErrorReport } from '~/lib/types/error-report'

export const sendErrorReport = async (report: TErrorReport) => {
  if (!functions) return
  await httpsCallable<TErrorReport>(functions, 'reportClientError')(report)
}
