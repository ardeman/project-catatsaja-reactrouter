import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'

export type TAiFeature =
  'receipt' | 'entries' | 'dictation' | 'photoText' | 'note' | 'task'

// Counts one Gemini call for the staff pages. What was sent is not stored,
// and a failed count must not undo the answer the person already has.
export const recordAiUse = (feature: TAiFeature) => {
  if (!functions) return
  void httpsCallable(functions, 'recordAiUse')({ feature }).catch(() => {})
}
