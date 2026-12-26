import { FirebaseError } from 'firebase/app'
import { httpsCallable } from 'firebase/functions'

import { functions } from '~/lib/configs/functions'

export type TAiFeature =
  'receipt' | 'entries' | 'dictation' | 'photoText' | 'note' | 'task'

// Before a Gemini call: throws when the account has used up its month. Only
// that answer stops the call: without one (offline, a slow Function), Gemini
// is still tried. The app calls Gemini itself, so this holds for the app, not
// for someone who changes it; the project's spend cap covers that.
export const checkAiUse = async (feature: TAiFeature) => {
  if (!functions) return
  try {
    await httpsCallable(functions, 'recordAiUse', { timeout: 8000 })({
      feature,
      check: true,
    })
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      error.code === 'functions/resource-exhausted'
    )
      throw new Error('ai/monthly-limit', { cause: error })
  }
}

// Counts one Gemini call for the staff pages. What was sent is not stored,
// and a failed count must not undo the answer the person already has.
export const recordAiUse = (feature: TAiFeature) => {
  if (!functions) return
  void httpsCallable(functions, 'recordAiUse')({ feature }).catch(() => {})
}
