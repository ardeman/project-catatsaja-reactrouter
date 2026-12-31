// Whether this browser hides money amounts, so a screen someone else can
// see does not show them. Kept per browser, not on the profile: a phone in
// public and a computer at home need not agree. Charts still show their
// shapes; the numbers themselves are replaced.

const key = 'hide-amounts'
const listeners = new Set<() => void>()

export const readHideAmounts = () => {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export const writeHideAmounts = (isHidden: boolean) => {
  try {
    localStorage.setItem(key, isHidden ? '1' : '0')
  } catch {
    // Storage blocked: the choice still applies for this visit.
  }
  for (const listener of listeners) listener()
}

export const subscribeHideAmounts = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
